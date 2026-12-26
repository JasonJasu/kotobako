// Kotobako for several people: everyone sees their own cards, and nobody else's.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cleanup, dir, installJapanese, load } from './setup.mjs';

process.env.KOTOBAKO_ACCOUNTS = '1';
delete process.env.KOTOBAKO_SIGNUP;
delete process.env.ONLINE_VOICE;
let gate, accounts, adminLink;
const said = [];
before(async () => {
	gate = await load('/src/lib/server/gate.ts');
	accounts = await load('/src/lib/server/accounts.ts');
	await accounts.prepareAccounts((text) => said.push(text));
	adminLink = said[0].match(/#(\S+)/)[1];
	await installJapanese();
});
after(async () => {
	(await accounts.accountsDB()).close();
	const { closeUser } = await load('/src/lib/server/db.ts');
	for (const id of existsSync(join(dir, 'users')) ? readdirSync(join(dir, 'users')) : []) await closeUser(id);
	await accounts.withUser('00000000-0000-0000-0000-000000000000', cleanup); // cleanup closes the database of whoever is signed in
});

const files = (folder, path = '') => readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(folder, e.name), `${path}/${e.name}`) : e.name === '+server.ts' ? [path] : []));
const ROUTES = files('src/routes/api').map((r) => `/api${r}`);
function find(pathname) {
	for (const route of ROUTES.toSorted((a, b) => a.includes('[') - b.includes('['))) {
		const m = pathname.match(new RegExp(`^${route.replace(/\[(\w+)\]/g, '(?<$1>[^/]+)')}$`));
		if (m) return { route, params: { ...m.groups } };
	}
}
let next = 0;
const browser = (address = `10.0.0.${++next}`, headers = {}) => {
	const jar = new Map();
	const ask = async (path, method = 'GET', body) => {
		const url = new URL(path, 'http://kotobako.example');
		const request = new Request(url, { method, headers: { 'user-agent': 'Firefox Linux', ...headers }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
		const cookies = { get: (k) => jar.get(k), set: (k, v, options) => { jar.set(k, v); ask.cookie = options; }, delete: (k) => jar.delete(k) };
		const res = await gate.answer({ url, request, cookies, locals: {}, getClientAddress: () => address }, async (event) => {
			const found = find(url.pathname);
			if (!found) return new Response('page');
			const handler = (await load(`/src/routes${found.route}/+server.ts`))[method];
			if (!handler) return new Response(null, { status: 405 });
			try { return await handler({ ...event, params: found.params }); } catch (e) {
				if (e?.status && e?.body) return Response.json(e.body, { status: e.status });
				throw e;
			}
		});
		const text = await res.text();
		return { status: res.status, headers: res.headers, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
	};
	return Object.assign(ask, { jar });
};
const PASSWORD = 'correct horse battery';
const ok = async (promise) => { const res = await promise; assert.equal(res.status, 200, JSON.stringify(res.body)); return res.body; };
const join_ = async (email, invite) => { const b = browser(); await ok(b('/api/account/signup', 'POST', { email, password: PASSWORD, invite })); return b; };
const invited = async (email) => join_(email, (await ok(admin('/api/admin/invites', 'POST', { note: email }))).path.split('#')[1]);
let admin, ann, ben;

test('nothing is open to someone who is not signed in', async () => {
	const stranger = browser();
	for (const path of ['/', '/decks', '/settings', '/account', '/admin', '/about']) assert.equal((await stranger(path)).headers.get('location'), '/login', path);
	const open = ['/api/login', '/api/account/login', '/api/account/signup', '/api/account/reset'];
	for (const route of ROUTES.filter((r) => !open.includes(r))) for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
		assert.ok([401, 404].includes((await stranger(route.replace(/\[\w+\]/g, 'x'), method)).status), `${method} ${route}`);
	}
	assert.equal((await stranger('/login')).body, 'page');
});

test('on the computer it runs on, one has to sign in too', async () => {
	assert.equal((await browser('127.0.0.1', { host: 'localhost:3000' })('/api/decks')).status, 401);
});

test('accounts are only made with an invitation, which works once', async () => {
	const stranger = browser(), make = (body) => stranger('/api/account/signup', 'POST', { email: 'eve@example.com', password: PASSWORD, ...body });
	assert.equal((await make()).status, 403);
	assert.equal((await make({ invite: 'made up' })).status, 403);
	assert.equal((await make({ invite: adminLink, password: 'short' })).status, 400);
	assert.equal((await make({ invite: adminLink, email: 'nonsense' })).status, 400);
	admin = await join_('Admin@Example.com ', adminLink);
	assert.equal((await ok(admin('/api/account'))).admin, true);
	assert.equal((await make({ invite: adminLink })).status, 403, 'used up');
	const { path } = await ok(admin('/api/admin/invites', 'POST', { note: 'two at once' })), invite = path.split('#')[1];
	assert.equal((await make({ invite, email: 'ADMIN@example.com' })).status, 409, 'one account for an address');
	const both = await Promise.all(['one@example.com', 'two@example.com'].map((email) => browser()('/api/account/signup', 'POST', { email, password: PASSWORD, invite })));
	assert.deepEqual(both.map((r) => r.status).sort(), [200, 403], 'even at the same moment');
	const { path: withdrawn, invites } = await ok(admin('/api/admin/invites', 'POST', {}));
	await ok(admin(`/api/admin/invites?id=${invites[0].id}`, 'DELETE'));
	assert.equal((await make({ invite: withdrawn.split('#')[1] })).status, 403);
	ann = await invited('ann@example.com');
	ben = await invited('ben@example.com');
	assert.equal((await ok(ann('/api/account'))).admin, false);
});

test('what one person has, another can neither see nor change', async () => {
	const [deck] = await ok(ann('/api/decks')), [bens] = await ok(ben('/api/decks'));
	assert.notEqual(deck.id, bens.id);
	await ann('/api/import', 'POST', { words: '猫 食べる 図書館', deck_id: deck.id });
	const cards = await ok(ann(`/api/cards?deck_id=${deck.id}`)), id = cards[0].id;
	assert.equal(cards.length, 3);
	await ok(ann(`/api/cards/${id}?action=review`, 'POST', { quality: 4 }));
	await ok(ann(`/api/cards/${id}`, 'PATCH', { notes: 'only for Ann' }));
	await ok(ann('/api/searches', 'POST', { words: [{ word: '猫', language: 'Japanese', reading: 'ねこ' }] }));
	await ok(ann('/api/settings', 'PATCH', { new_per_day: 3 }));
	const everything = async () => { const { created, ...rest } = await ok(ann('/api/backup')); rest.tables.settings = rest.tables.settings.filter((s) => s.key !== 'backup_downloaded'); return JSON.stringify(rest); };
	const before = await everything();

	const secrets = [deck.id, ...cards.map((c) => c.id), 'only for Ann'];
	assert.ok(before.includes('only for Ann'));
	for (const route of ROUTES) for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
		if (/^\/api\/(account|admin|dictionaries|audio|voices)/.test(route)) continue; // no cards there
		const path = route.replace('[id]', id) + `?deck_id=${deck.id}&id=${method === 'DELETE' && route === '/api/decks' ? deck.id : id}&ids=${id}&action=review`;
		const body = { deck_id: deck.id, id: route.includes('decks') ? deck.id : id, quality: 1, name: 'taken', words: [], meaning: 'taken' };
		const res = await ben(path, method, body).catch((e) => ({ body: String(e) }));
		for (const secret of secrets) assert.ok(!JSON.stringify(res.body).includes(secret), `${method} ${route} shows ${secret}`);
	}
	assert.equal(await everything(), before, 'and nothing of it has changed');
	assert.equal((await ok(ben('/api/settings'))).new_per_day, 15);
	assert.deepEqual((await ok(ben('/api/searches?language=Japanese'))).searches, []);
});

test('many people at once each get their own answers', async () => {
	const [a] = await ok(ann('/api/decks')), [d] = await ok(admin('/api/decks'));
	const answers = await Promise.all(Array.from({ length: 24 }, (_, i) => ok((i % 2 ? ann : admin)('/api/decks'))));
	answers.forEach(([deck], i) => assert.equal(deck.id, (i % 2 ? a : d).id));
});

test('work that belongs to nobody opens no file', async () => {
	const { getDB } = await load('/src/lib/server/db.ts');
	assert.throws(() => getDB(), /Nobody is signed in/);
	assert.ok(!existsSync(join(dir, 'kotobako.db')));
});

test('only an admin manages dictionaries and people', async () => {
	for (const [path, method] of [['/api/dictionaries', 'POST'], ['/api/dictionaries?id=jmdict', 'DELETE'], ['/api/admin/users', 'GET'], ['/api/admin/users', 'PATCH'], ['/api/admin/invites', 'POST'], ['/api/admin/reset', 'POST'], ['/api/admin/users/', 'GET']]) {
		assert.equal((await ann(path, method, { id: 'jmdict' })).status, 403, `${method} ${path}`);
	}
	assert.equal((await ann('/admin')).headers.get('location'), '/');
	assert.deepEqual((await ok(ann('/api/dictionaries'))).map((p) => p.id), ['jmdict'], 'others see what is installed');
	const all = await ok(admin('/api/dictionaries'));
	assert.ok(all.length > 5 && !all.some((p) => p.id === 'levels-german'), 'and lists that may not be passed on are left out');
	for (const route of ['/api/password', '/api/backup/folder']) for (const method of ['GET', 'POST', 'PUT']) assert.equal((await admin(route, method)).status, 404, 'the server itself stays closed');
});

test('writing an address in another way opens nothing more', async () => {
	assert.equal((await browser()('/%61pi/decks')).status, 401);
	assert.equal((await ann('/api/dictionarie%73?id=jmdict', 'DELETE')).status, 403);
	assert.equal((await ann('/api/admi%6e/users')).status, 403);
	assert.equal((await ann('/api/backup/folde%72')).status, 404);
});

test('shows where someone is signed in, and signs those devices out', async () => {
	const phone = browser('10.9.9.9', { 'user-agent': 'Safari iPhone', 'x-forwarded-proto': 'https' });
	assert.equal((await phone('/api/account/login', 'POST', { email: 'ann@example.com', password: 'not this one' })).status, 401);
	await ok(phone('/api/account/login', 'POST', { email: ' ANN@example.com', password: PASSWORD }));
	assert.deepEqual([phone.cookie.httpOnly, phone.cookie.secure, phone.cookie.sameSite], [true, true, 'lax']);
	const { sessions, history } = await ok(ann('/api/account'));
	assert.equal(sessions.length, 2);
	assert.equal(sessions.filter((s) => s.here).length, 1);
	assert.deepEqual(history.slice(0, 2).map((h) => [h.ok, h.address]), [[true, '10.9.9.9'], [false, '10.9.9.9']]);
	const other = sessions.find((s) => !s.here);
	await ok(ben(`/api/account/sessions?id=${other.id}`, 'DELETE'));
	assert.equal((await phone('/api/decks')).status, 200, 'only by its owner');
	await ok(ann(`/api/account/sessions?id=${other.id}`, 'DELETE'));
	assert.equal((await phone('/api/decks')).status, 401);
});

test('logging out ends the session, not only the cookie', async () => {
	const b = browser();
	await ok(b('/api/account/login', 'POST', { email: 'ben@example.com', password: PASSWORD }));
	const [[name, token]] = b.jar;
	await ok(b('/api/account/logout', 'POST'));
	assert.equal(b.jar.size, 0);
	b.jar.set(name, token);
	assert.equal((await b('/api/decks')).status, 401);
});

test('sessions end by themselves', async () => {
	const b = browser(), db = await accounts.accountsDB();
	await ok(b('/api/account/login', 'POST', { email: 'ben@example.com', password: PASSWORD }));
	await db.execute({ sql: 'UPDATE sessions SET expires=1 WHERE seen_at=(SELECT MAX(seen_at) FROM sessions) AND address=?', args: [`10.0.0.${next}`] });
	assert.equal((await b('/api/decks')).status, 401);
});

test('slows down guessing, also when it comes all at once', async () => {
	const guesser = browser('10.6.6.6'), guess = (email) => guesser('/api/account/login', 'POST', { email, password: 'guess' });
	const all = await Promise.all(Array.from({ length: 14 }, (_, i) => guess(`nobody${i}@example.com`)));
	assert.deepEqual([all.filter((r) => r.status === 401).length, all.filter((r) => r.status === 429).length], [10, 4]);
	const [known, unknown] = [await browser()('/api/account/login', 'POST', { email: 'ann@example.com', password: 'guess' }), await browser()('/api/account/login', 'POST', { email: 'nobody@example.com', password: 'guess' })];
	assert.deepEqual(known.body, unknown.body, 'the answer does not say who has an account');
});

test('a new password signs other devices out, and a link for one works once', async () => {
	const phone = browser(), login = (password) => browser()('/api/account/login', 'POST', { email: 'ann@example.com', password });
	await ok(phone('/api/account/login', 'POST', { email: 'ann@example.com', password: PASSWORD }));
	assert.equal((await ann('/api/account/password', 'POST', { old: 'wrong', password: 'a new password' })).status, 403);
	await ok(ann('/api/account/password', 'POST', { old: PASSWORD, password: 'a new password' }));
	assert.equal((await phone('/api/decks')).status, 401);
	assert.equal((await ann('/api/decks')).status, 200);
	assert.equal((await login(PASSWORD)).status, 401);

	const { id } = (await ok(admin('/api/admin/users'))).find((u) => u.email === 'ann@example.com');
	const token = (await ok(admin('/api/admin/reset', 'POST', { id }))).path.split('#')[1], fresh = browser();
	await ok(fresh('/api/account/reset', 'POST', { token, password: PASSWORD }));
	assert.equal((await ann('/api/decks')).status, 401);
	assert.equal((await browser()('/api/account/reset', 'POST', { token, password: PASSWORD })).status, 403);
	ann = fresh;
});

test('an admin can turn an account off, but not their own', async () => {
	const people = await ok(admin('/api/admin/users')), id = (email) => people.find((u) => u.email === email).id;
	await ok(admin('/api/admin/users', 'PATCH', { id: id('ben@example.com'), disabled: true }));
	assert.equal((await ben('/api/decks')).status, 401);
	assert.equal((await browser()('/api/account/login', 'POST', { email: 'ben@example.com', password: PASSWORD })).status, 403);
	assert.equal((await admin('/api/admin/users', 'PATCH', { id: id('admin@example.com'), admin: false })).status, 400);
	assert.equal((await admin('/api/account', 'DELETE', { password: PASSWORD })).status, 409, 'someone has to be the admin');
});

test('passwords and tokens are never written down', async () => {
	const text = readFileSync(join(dir, 'accounts.db'), 'latin1');
	for (const secret of [PASSWORD, adminLink, ...ann.jar.values()]) assert.ok(!text.includes(secret));
});

test('copies are kept for each person, and one can only restore their own', async () => {
	await accounts.dailyAccounts();
	const { id } = (await ok(admin('/api/admin/users'))).find((u) => u.email === 'ann@example.com');
	const own = await ok(ann('/api/backup/auto'));
	assert.deepEqual(own.map((b) => b.name), readdirSync(join(dir, 'users', id, 'backups')));
	assert.ok(own.length && readdirSync(join(dir, 'backups')).some((f) => f.startsWith('accounts-')));
	assert.equal((await admin('/api/backup/auto', 'POST', { name: own[0].name })).status, 400);
	assert.equal((await admin('/api/backup/auto', 'POST', { name: `../../${id}/backups/${own[0].name}` })).status, 400);
	assert.equal((await ok(ann('/api/backup/auto', 'POST', { name: own[0].name }))).cards, 3);
});

test('deleting an account deletes everything in it', async () => {
	const { id } = (await ok(admin('/api/admin/users'))).find((u) => u.email === 'ann@example.com');
	assert.equal((await ann('/api/account', 'DELETE', { password: 'wrong' })).status, 403);
	assert.ok(existsSync(join(dir, 'users', id, 'kotobako.db')));
	await ok(ann('/api/account', 'DELETE', { password: PASSWORD }));
	assert.ok(!existsSync(join(dir, 'users', id)));
	assert.equal((await ann('/api/decks')).status, 401);
	const db = await accounts.accountsDB();
	for (const table of ['sessions', 'logins']) assert.equal((await db.execute({ sql: `SELECT * FROM ${table} WHERE user_id=?`, args: [id] })).rows.length, 0);
});

test('the first admin can get back in from the server', async () => {
	process.env.KOTOBAKO_RESET = 'admin@example.com';
	said.length = 0;
	await accounts.prepareAccounts((text) => said.push(text));
	delete process.env.KOTOBAKO_RESET;
	assert.equal(said.length, 1, 'and no second link for a first admin');
	await ok(browser()('/api/account/reset', 'POST', { token: said[0].match(/#(\S+)/)[1], password: 'another password' }));
});

test('sign-up can be opened to everyone', async () => {
	process.env.KOTOBAKO_SIGNUP = 'open';
	const b = await join_('anyone@example.com');
	delete process.env.KOTOBAKO_SIGNUP;
	assert.equal((await ok(b('/api/account'))).admin, false);
});

test('Google is only asked when that is turned on', async () => {
	const { usesOnlineVoice } = await load('/src/lib/server/online-voice.ts');
	assert.equal(usesOnlineVoice(), false);
	process.env.ONLINE_VOICE = 'on';
	assert.equal(usesOnlineVoice(), true);
	delete process.env.ONLINE_VOICE;
});
