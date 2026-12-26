// One Kotobako for people with an account and for those who only look around: neither ever gets what is the other's.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cleanup, dir, installFrench, installJapanese, load } from './setup.mjs';

Object.assign(process.env, { KOTOBAKO_ACCOUNTS: '1', KOTOBAKO_VISITORS: 'on', KOTOBAKO_SIGNUP: 'open' });
const PASSWORD = 'correct horse battery';
let gate, accounts, db, ann, deck, card;
before(async () => {
	await installJapanese();
	gate = await load('/src/lib/server/gate.ts');
	accounts = await load('/src/lib/server/accounts.ts');
	db = await load('/src/lib/server/db.ts');
	await accounts.prepareAccounts(() => {});
	await db.openSamples();
	await gate.updateSamples();
	ann = browser();
	assert.equal((await ann('/api/account/signup', 'POST', { email: 'ann@example.com', password: PASSWORD })).status, 200);
	deck = (await ann('/api/decks', 'POST', { name: 'only for Ann' })).body;
	await ann('/api/import', 'POST', { deck_id: deck.id, words: '図書館' });
	card = (await ann(`/api/cards?deck_id=${deck.id}`)).body[0];
	assert.ok(card.id);
});
after(async () => {
	db.closeSamples();
	(await accounts.accountsDB()).close();
	for (const id of readdirSync(join(dir, 'users'))) await db.closeUser(id);
	await accounts.withUser('00000000-0000-0000-0000-000000000000', cleanup);
});

const files = (folder, path = '') => readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(folder, e.name), `${path}/${e.name}`) : e.name === '+server.ts' ? [path] : []));
const ROUTES = files('src/routes/api').map((r) => `/api${r}`);
function find(pathname) {
	for (const route of ROUTES.toSorted((a, b) => a.includes('[') - b.includes('['))) {
		const m = decodeURI(pathname).match(new RegExp(`^${route.replace(/\[(\w+)\]/g, '(?<$1>[^/]+)')}$`));
		if (m) return { route, params: { ...m.groups } };
	}
}
let next = 0;
function browser(as, jar = new Map()) {
	const ask = async (path, method = 'GET', body, own = as) => {
		const url = new URL(path, 'http://kotobako.example');
		const request = new Request(url, { method, headers: own ? { 'x-kotobako-as': own } : {}, body: ['GET', 'HEAD'].includes(method) ? undefined : JSON.stringify(body ?? {}) });
		const cookies = { get: (k) => jar.get(k), set: (k, v) => jar.set(k, v), delete: (k) => jar.delete(k) }, locals = {};
		const address = `10.3.${next >> 8}.${next++ & 255}`; // so the limit for one visitor isn't reached
		const res = await gate.answer({ url, request, cookies, locals, getClientAddress: () => address }, async (event) => {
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
		return { status: res.status, to: res.headers.get('location'), locals, text, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
	};
	return Object.assign(ask, { jar });
}
const samples = async () => { const { asUser, VISITOR } = await load('/src/lib/server/user.ts'); return asUser(VISITOR, async () => { const rows = []; for (const t of ['decks', 'cards', 'reviews', 'searches', 'settings', 'activity', 'known_words', 'deleted_cards']) rows.push((await db.getDB().execute(`SELECT * FROM ${t}`)).rows); return JSON.stringify(rows); }); };

test('everyone may look around, but one needs an account for things of one\'s own', async () => {
	const visitor = browser();
	for (const path of ['/', '/dictionary?q=x', '/grammar', '/writing/%E7%8C%AB', '/match', '/about', '/login', '/signup']) {
		const res = await visitor(path);
		assert.deepEqual([res.status, res.locals.visitor, res.locals.user], [200, true, undefined], path);
	}
	for (const path of ['/decks', '/progress', '/settings', '/account', '/admin', '/%64ecks', '/decks/']) assert.deepEqual([(await visitor(path)).status, (await visitor(path)).to], [303, '/login'], path);
	assert.deepEqual((await visitor('/api/decks')).body.map((d) => d.name), ['Japanese']);
	assert.equal((await visitor('/api/dictionary?word=%E7%8C%AB&lang=Japanese')).body.word, '猫');
	const packs = (await visitor('/api/dictionaries')).body;
	assert.ok(packs.length && packs.every((p) => p.installed && !('error' in p)));
});

test('no route shows a visitor what someone has, or lets them change anything', async () => {
	const before = await samples(), mine = JSON.stringify([(await ann('/api/decks')).body, (await ann(`/api/cards?deck_id=${deck.id}`)).body, (await ann('/api/settings')).body]);
	const people = (await (await accounts.accountsDB()).execute('SELECT * FROM users')).rows.length;
	const secrets = [deck.id, card.id, 'only for Ann', 'ann@example.com'];
	for (const as of [undefined, 'visitor']) for (const route of ROUTES) for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) for (const disguise of [false, true]) {
		if (/account\/(login|signup|reset)$/.test(route)) continue; // these are for people who aren't signed in
		const path = route.replace('[id]', card.id).replace('/api/', disguise ? '/%61pi/' : '/api/');
		const res = await browser(as)(`${path}?id=${deck.id}&deck_id=${deck.id}&ids=${card.id}&word=x&action=review&char=x`, method, { id: deck.id, deck_id: deck.id, card_id: card.id, name: 'changed', words: '猫', text: '猫', quality: 4, theme: 'light', level: 5 });
		for (const secret of secrets) assert.ok(!res.text.includes(secret), `${method} ${path} shows ${secret}`);
		if (method !== 'GET') assert.ok([403, 404].includes(res.status), `${method} ${path} answers ${res.status}`);
	}
	assert.equal(await samples(), before, 'the sample decks are as they were');
	assert.equal(JSON.stringify([(await ann('/api/decks')).body, (await ann(`/api/cards?deck_id=${deck.id}`)).body, (await ann('/api/settings')).body]), mine);
	assert.equal((await (await accounts.accountsDB()).execute('SELECT * FROM users')).rows.length, people);
	assert.ok(!existsSync(join(dir, 'users', 'visitor')));
});

test('each gets their own answers, also at the same time', async () => {
	const answers = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 3 ? ann : browser())('/api/decks').then((r) => [i, r])));
	for (const [i, { status, body }] of answers) if (status === 200) assert.equal(body.some((d) => d.id === deck.id), i % 3 > 0);
	assert.ok(answers.some(([i, r]) => i % 3 && r.status === 200) && answers.some(([i, r]) => !(i % 3) && r.status === 200));
});

test('a page left open while someone signs in or out elsewhere never mixes the two', async () => {
	assert.ok((await ann('/api/decks', 'GET', null, 'member')).body.some((d) => d.id === deck.id));
	assert.deepEqual((await ann('/api/decks', 'GET', null, 'visitor')).body.map((d) => d.name), ['Japanese'], 'opened before signing in');
	assert.equal((await ann('/api/decks', 'POST', { name: 'x' }, 'visitor')).status, 403);
	assert.equal((await browser('member')('/api/decks')).status, 401, 'opened before signing out');
	const ended = browser(undefined, new Map([['kotobako_account', 'ended']]));
	assert.equal((await ended('/api/decks')).status, 401);
	assert.equal((await ended('/')).locals.visitor, true, 'the next page is one for visitors');
	assert.equal(ended.jar.size, 0);
	assert.equal((await ended('/api/decks')).status, 200);
});

test('many visitors leave room for people with an account', async () => {
	const { atMost } = await load('/src/lib/server/turns.ts');
	const taken = Array.from({ length: 15 }, () => atMost('visitors', 15));
	assert.equal((await browser()('/api/decks')).status, 503);
	assert.equal((await ann('/api/decks')).status, 200);
	taken.forEach((done) => done());
	assert.equal((await browser()('/api/decks')).status, 200);
});

test('the sample decks follow the dictionaries, and start anew', async () => {
	await installFrench();
	await gate.updateSamples();
	assert.deepEqual((await browser()('/api/decks')).body.map((d) => d.name).sort(), ['French', 'Japanese']);
	assert.ok((await ann('/api/decks')).body.every((d) => !['French', 'Japanese'].includes(d.name)));
	db.closeSamples();
	await db.openSamples();
	assert.equal((await browser()('/api/decks')).status, 200);
});
