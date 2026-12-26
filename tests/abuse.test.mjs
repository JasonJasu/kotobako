// Kotobako for several people, when one of them asks for far too much.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cleanup, dir, installJapanese, load } from './setup.mjs';

Object.assign(process.env, { KOTOBAKO_ACCOUNTS: '1', KOTOBAKO_SIGNUP: 'open', KOTOBAKO_MAX_ACCOUNTS: '12', KOTOBAKO_USER_MB: '1' });
const PASSWORD = 'correct horse battery', MB = 2 ** 20;
let gate, accounts, turns, admin, ann, ben;
before(async () => {
	gate = await load('/src/lib/server/gate.ts');
	accounts = await load('/src/lib/server/accounts.ts');
	turns = await load('/src/lib/server/turns.ts');
	const said = [];
	await accounts.prepareAccounts((text) => said.push(text));
	await installJapanese();
	admin = await member('admin@example.com', said[0].match(/#(\S+)/)[1]);
	ann = await member('ann@example.com');
	ben = await member('ben@example.com');
});
after(async () => {
	(await accounts.accountsDB()).close();
	const { closeUser } = await load('/src/lib/server/db.ts');
	for (const id of readdirSync(join(dir, 'users'))) await closeUser(id);
	await accounts.withUser('00000000-0000-0000-0000-000000000000', cleanup);
});

let next = 0;
// Answers as the server does, without reading what comes back
function browser(address = `10.1.0.${++next}`) {
	const jar = new Map();
	const send = (path, method = 'GET', body) => {
		const url = new URL(path, 'http://kotobako.example');
		const sent = method === 'GET' ? {} : { body: body instanceof ReadableStream ? body : JSON.stringify(body ?? {}), duplex: 'half' };
		const request = new Request(url, { method, ...sent });
		const cookies = { get: (k) => jar.get(k), set: (k, v) => jar.set(k, v), delete: (k) => jar.delete(k) };
		return gate.answer({ url, request, cookies, locals: {}, getClientAddress: () => address }, async (event) => {
			const handler = (await load(`/src/routes${url.pathname}/+server.ts`))[method];
			try { return await handler({ ...event, params: {} }); } catch (e) {
				if (e?.status && e?.body) return Response.json(e.body, { status: e.status });
				throw e;
			}
		});
	};
	const ask = async (...args) => {
		const res = await send(...args), text = await res.text();
		return { status: res.status, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
	};
	return Object.assign(ask, { send });
}
const signUp = (email, invite, b = browser()) => b('/api/account/signup', 'POST', { email, password: PASSWORD, ...(invite && { invite }) });
async function member(email, invite) {
	const b = browser(), res = await signUp(email, invite, b);
	assert.equal(res.status, 200, JSON.stringify(res.body));
	return b;
}
const deck = async (who) => (await who('/api/decks')).body[0].id;
const idOf = async (email) => (await admin('/api/admin/users')).body.find((u) => u.email === email)?.id;
const never = () => { let end; return { body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{')); end = () => c.close(); } }), end: () => end() }; };

test('requests that never finish only hold up whoever sends them', async () => {
	const slow = Array.from({ length: 40 }, never);
	const answers = slow.map((s) => ann('/api/decks', 'POST', s.body));
	await new Promise((r) => setTimeout(r, 50));
	assert.equal((await ben('/api/decks')).status, 200);
	assert.equal((await ann('/api/decks')).status, 429);
	for (const s of slow) s.end();
	assert.equal((await Promise.all(answers)).filter((r) => r.status === 429).length, 28);
	assert.equal((await ann('/api/decks')).status, 200, 'and it is over when they end');
});

test('a list of words has a limit, and others are answered while it is added', async () => {
	const deck_id = await deck(ann);
	const words = (n) => Array.from({ length: n }, (_, i) => `zq${i}`).join('\n');
	const refused = await ann('/api/import', 'POST', { deck_id, words: words(5001) });
	assert.deepEqual([refused.status, refused.body.error], [413, "That's 5,001 words. The limit is 5,000 at once, so split it into parts."]);
	assert.equal((await ann('/api/known', 'POST', { deck_id, known: true, words: words(5001).split('\n') })).status, 413);
	assert.equal((await ann('/api/article', 'PUT', { deck_id, words: words(5001).split('\n').map((word) => ({ word })) })).status, 413);

	const running = await ann.send('/api/import', 'POST', { deck_id, words: words(2000) });
	assert.equal((await ben('/api/decks')).status, 200);
	assert.equal((await ann('/api/import', 'POST', { deck_id, words: '猫' })).status, 429, 'one at a time');
	await running.body.cancel(); // the page was closed
	const again = await ann('/api/import', 'POST', { deck_id, words: '猫' });
	assert.equal(again.status, 200);
	assert.match(again.body, /"done"/);
	assert.equal((await ann('/api/import', 'POST', { deck_id, words: '図書館' })).status, 200, 'the turn is given back when it ends');
});

test('nobody can send more than is useful', async () => {
	assert.equal((await browser()('/api/account/login', 'POST', { email: 'a@example.com', password: 'x'.repeat(20_000) })).status, 413);
	assert.equal((await ann('/api/decks', 'POST', { name: 'x'.repeat(3 * MB) })).status, 413);
	const endless = { headers: new Headers(), body: new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(1000)); } }) };
	assert.equal((await turns.readAll({ request: endless }, 10_000)).status, 413, 'also when it does not say how much it is');
});

test('someone who guesses a password elsewhere does not lock its owner out', async () => {
	const home = browser('10.2.0.1');
	assert.equal((await signUp('cleo@example.com', null, home)).status, 200);
	const logIn = (b, password) => b('/api/account/login', 'POST', { email: 'cleo@example.com', password });
	for (let i = 0; i < 10; i++) assert.equal((await logIn(browser(), 'guess')).status, 401);
	assert.equal((await logIn(browser(), PASSWORD)).status, 429, 'guessing from many places is still slowed down');
	assert.equal((await logIn(home, PASSWORD)).status, 200);
	for (let i = 0; i < 10; i++) await logIn(home, 'guess');
	assert.equal((await logIn(home, PASSWORD)).status, 429, 'and so is guessing from where the owner was');
});

test('the copies of one person have a limit, and deleting makes room again', async () => {
	const id = await idOf('ben@example.com'), folder = join(dir, 'users', id), size = (f) => statSync(join(folder, f)).size;
	const backup = (n) => ({ app: 'kotobako', format: 1, tables: { decks: [{ id: 'd', name: 'Large', language: 'Japanese' }], cards: Array.from({ length: n }, (_, i) => ({ id: `c${i}`, deck_id: 'd', word: `w${i}`, language: 'Japanese', meaning: 'x'.repeat(10_000) })) } });
	for (let i = 0; i < 6; i++) assert.equal((await ben('/api/backup', 'POST', backup(60))).status, 200);
	const copies = readdirSync(join(folder, 'backups'));
	assert.ok(copies.length >= 1 && copies.reduce((n, f) => n + size(`backups/${f}`), 0) <= MB, `${copies.length} copies`);
	assert.ok((await admin('/api/admin/users')).body.find((u) => u.id === id).size > size('kotobako.db'), 'the admin sees the copies too');

	assert.equal((await ben('/api/backup', 'POST', backup(200))).status, 200);
	assert.equal((await ben('/api/decks', 'POST', { name: 'More' })).status, 413);
	await ben('/api/decks?id=d', 'DELETE');
	assert.equal((await ben('/api/decks/trash?id=d', 'DELETE')).status, 200);
	assert.equal((await ben('/api/decks', 'POST', { name: 'More' })).status, 200);
	assert.ok(size('kotobako.db') < MB);
});

test('an admin can delete an account that is turned off', async () => {
	const id = await idOf('ben@example.com'), gone = `/api/admin/users?id=${id}`;
	assert.equal((await ann(gone, 'DELETE')).status, 403);
	assert.equal((await admin(gone, 'DELETE')).status, 409, 'not while it is in use');
	assert.equal((await admin(`/api/admin/users?id=${await idOf('admin@example.com')}`, 'DELETE')).status, 400);
	const slow = never(), late = ben('/api/decks', 'POST', slow.body); // sent before, and complete only afterwards
	await admin('/api/admin/users', 'PATCH', { id, disabled: true });
	assert.equal((await admin(gone, 'DELETE')).status, 200);
	slow.end();
	assert.equal((await late).status, 401);
	assert.ok(!existsSync(join(dir, 'users', id)));
	assert.equal(await idOf('ben@example.com'), undefined);
});

test('open sign-up has a limit an hour and in all, also when many come at once', async () => {
	const count = async () => (await admin('/api/admin/users')).body.length;
	const all = await Promise.all(Array.from({ length: 20 }, (_, i) => signUp(`many${i}@example.com`)));
	assert.equal(await count(), 10);
	assert.ok(all.every((r) => [200, 503].includes(r.status)));
	assert.match((await browser()('/api/account/signup')).body.full, /in an hour/);
	await (await accounts.accountsDB()).execute('UPDATE users SET created_at=created_at-7200');
	await Promise.all(Array.from({ length: 5 }, (_, i) => signUp(`later${i}@example.com`)));
	assert.equal(await count(), 12);
	assert.match((await browser()('/api/account/signup')).body.full, /no room/);
	const { path } = (await admin('/api/admin/invites', 'POST', { note: 'Dan' })).body;
	assert.equal((await signUp('dan@example.com', path.split('#')[1])).status, 200, 'an invitation still works');
});
