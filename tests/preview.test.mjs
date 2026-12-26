// The public preview: everyone can read, and nobody can change anything.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, dir, installJapanese, installNames, installPitch, load, openDatabase } from './setup.mjs';

// A stand-in for the VOICEVOX engine
const SOUNDS = { 図書館: ['ト', 'ショ', 'カ', 'ン'], 上手: ['ジョ', 'オ', 'ズ'], うわて: ['ウ', 'ワ', 'テ'], 山田: ['ヤ', 'マ', 'ダ'], 猫: ['ネ', 'コ'] };
const asked = [];
const phrase = (text) => [{ moras: (SOUNDS[text] ?? ['ア']).map((t) => ({ text: t, vowel: 'a', vowel_length: 0.1, pitch: 5 })), accent: 1, pause_mora: null, is_interrogative: false }];
const server = createServer(async (req, res) => {
	let body = '';
	for await (const chunk of req) body += chunk;
	const url = new URL(req.url, 'http://x'), data = body && JSON.parse(body);
	asked.push([url.pathname, data, url.searchParams]);
	if (url.pathname === '/speakers') return res.end(JSON.stringify([{ name: '四国めたん', speaker_uuid: 'a', styles: [{ name: 'ノーマル', id: 2, type: 'talk' }, { name: 'あまあま', id: 0, type: 'talk' }, { name: '歌', id: 9, type: 'sing' }] }, { name: 'ずんだもん', speaker_uuid: 'b', styles: [{ name: 'ノーマル', id: 3, type: 'streaming_talk' }] }]));
	if (url.pathname === '/accent_phrases') return res.end(JSON.stringify(phrase(url.searchParams.get('text'))));
	if (url.pathname === '/mora_data') return res.end(body);
	res.end('RIFF');
});

const CARDS = 'the cards of whoever runs it';
let preview, db;
before(async () => {
	process.env.KOTOBAKO_PREVIEW = '1';
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	process.env.VOICEVOX_URL = `http://127.0.0.1:${server.address().port}/`;
	process.env.VOICEVOX_STYLE = readFileSync('compose.preview.yaml', 'utf8').match(/VOICEVOX_STYLE:-(\d+)/)[1];
	writeFileSync(join(dir, 'kotobako.db'), CARDS);
	writeFileSync(join(dir, 'kotoba.db'), CARDS);
	preview = await load('/src/lib/server/preview.ts');
	db = await openDatabase();
	await installJapanese();
	await installPitch();
	await installNames();
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const german = ['Haus', 'Hund', 'gehen'].map((word) => JSON.stringify({ word, pos: word === 'gehen' ? 'verb' : 'noun', senses: [{ glosses: [`${word} in English`] }] }));
	await importPack('wiktionary-german', [{ format: 'wiktionary', path: dictFile('de.gz', german.join('\n')) }]);
	const list = join(dir, 'de-levels.csv');
	writeFileSync(list, '"Lemma","URL"\n' + ['Haus', 'Hund', 'gehen'].map((w) => `"${w}","https://www.dwds.de/wb/${w}"`).join('\n'));
	await importPack('levels-german', [{ format: 'levels', level: 1, path: list }]);
	await (await load('/src/lib/server/sample-decks.ts')).makeSampleDecks();
});
after(() => { server.close(); return cleanup(); });

const event = (path, method = 'GET', address = '1.2.3.4') => ({ url: new URL(path, 'http://kotobako.example'), request: new Request('http://kotobako.example' + path, { method }), getClientAddress: () => address });
const status = (...args) => preview.refuse(event(...args))?.status ?? 'open';

test('only reading is answered', () => {
	for (const path of ['/', '/dictionary?q=x', '/grammar', '/writing/letters', '/about', '/api/dictionary?word=x', '/api/decks', '/api/cards?deck_id=x', '/api/kanji/parts', '/api/audio?natural&word=x']) assert.equal(status(path), 'open', path);
	for (const path of ['/decks', '/settings', '/progress', '/login']) assert.equal(status(path), 303, path);
	for (const route of ['backup', 'backup/auto', 'backup/folder', 'anki?deck_id=x', 'decks/file?deck_id=x', 'decks/trash', 'cards/trash', 'searches', 'activity', 'progress', 'password', 'login', 'starter', 'cards/x/history']) assert.equal(status(`/api/${route}`), 403, route);
	for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) for (const route of ['decks', 'dictionary', 'dictionaries', 'settings', 'cards?id=x', 'cards/x?action=review', 'grammar', 'article', 'import', 'undo']) assert.equal(status(`/api/${route}`, method), 403, `${method} ${route}`);
	assert.equal(status('/api/cards/x?action=hint', 'POST'), 'open', 'a hint only reads');
	assert.equal(status(`/api/dictionary?word=${'x'.repeat(101)}`), 400);
});

test('every route of the API is either listed as open or refused', () => {
	const routes = (folder, path = '') => readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? routes(join(folder, e.name), `${path}${path && '/'}${e.name}`) : e.name === '+server.ts' ? [path] : []));
	const open = routes('src/routes/api').filter((route) => status(`/api/${route}`, 'GET', `route ${route}`) === 'open');
	assert.deepEqual(open.sort(), ['audio', 'cards', 'decks', 'dictionaries', 'dictionary', 'grammar', 'kanji', 'kanji/parts', 'settings', 'stats', 'strokes', 'voices']);
});

test('one visitor can ask a lot, but not everything', () => {
	const at = Date.now(), ask = (address, now = at) => preview.refuse(event('/api/decks', 'GET', address), now)?.status ?? 'open';
	for (let i = 0; i < 120; i++) assert.equal(ask('9.9.9.9'), 'open');
	assert.equal(ask('9.9.9.9'), 429);
	assert.equal(ask('9.9.9.8'), 'open', 'others are unaffected');
	assert.equal(ask('9.9.9.9', at + 61_000), 'open', 'and only for a minute');
	for (let i = 0; i < 121; i++) ask(`2001:db8:1:2::${i}`);
	assert.equal(ask('2001:db8:1:2::ffff'), 429, 'one home has many of the long addresses');
	assert.equal(ask('2001:db8:1:3::1'), 'open');
});

test('a busy server says so instead of getting slower', async () => {
	let finish;
	const wait = new Promise((r) => { finish = r; }), at = event('/api/decks');
	const running = Array.from({ length: 30 }, () => preview.inTurn(at, () => wait));
	assert.equal((await preview.inTurn(at, () => new Response('ok'))).status, 503);
	assert.equal((await preview.inTurn(event('/dictionary'), () => new Response('ok'))).status, 200, 'pages still open');
	finish(new Response('ok'));
	await Promise.all(running);
	assert.equal((await preview.inTurn(at, () => new Response('ok'))).status, 200);
});

test('never opens the cards of whoever runs it', () => {
	assert.ok(existsSync(join(dir, 'preview.db')));
	for (const name of ['kotobako.db', 'kotoba.db']) assert.equal(readFileSync(join(dir, name), 'utf8'), CARDS, name);
});

test('has a sample deck for each dictionary, and leaves out lists that may not be passed on', async () => {
	const decks = (await call('decks', 'GET')).body;
	assert.deepEqual(decks.map((d) => d.name), ['Japanese', 'German']);
	assert.ok((await call('cards', 'GET', { query: { deck_id: decks[0].id } })).body.length > 0);
	const packs = (await call('dictionaries', 'GET')).body;
	assert.ok(packs.every((p) => p.installed) && !packs.some((p) => p.id === 'levels-german'));
	assert.equal((await call('dictionary', 'GET', { query: { word: 'Haus', lang: 'German' } })).body.level ?? null, null);
	await (await load('/src/lib/server/sample-decks.ts')).makeSampleDecks();
	assert.equal((await call('decks', 'GET')).body.length, 2, 'made anew, not added again');
});

test('answers stay in the browser tab', async () => {
	const { answerHere } = await load('/src/lib/preview.ts');
	const [deck] = (await call('decks', 'GET')).body, { lookup, saveCard } = await load('/src/lib/server/lookup.ts');
	for (const word of ['猫', '昼食', '図書館', '行く']) await saveCard(deck.id, await lookup(word, 'Japanese')); // the small test dictionary has few of the words
	const before = JSON.stringify((await db.execute('SELECT * FROM cards')).rows);
	const ask = async (path) => { const url = new URL(path, 'http://x'); return (await call(url.pathname.slice(5), 'GET', { query: Object.fromEntries(url.searchParams) })).body; };
	const here = (path, method = 'GET', body) => answerHere(path, method, body, ask);
	const due = () => here(`/api/cards?deck_id=${deck.id}&queue=due&limit=60&mode=flip`), stats = () => here(`/api/stats?deck_id=${deck.id}`);
	const review = (id, quality, practice = false) => here(`/api/cards/${id}?action=review`, 'POST', { quality, practice });

	const cards = await due(), [first, second] = cards;
	assert.equal((await stats()).due, cards.length);
	await review(first.id, 4);
	assert.deepEqual((await due()).map((c) => c.id), cards.slice(1).map((c) => c.id));
	assert.deepEqual(await review(second.id, 1), { struggling: false });
	assert.ok(!(await due()).slice(0, 1).some((c) => c.id === second.id), 'a missed card waits for the others');
	for (const c of cards.slice(2)) await review(c.id, 5);
	assert.deepEqual((await due()).map((c) => [c.id, c.learning]), [[second.id, 1]], 'and then comes back');
	assert.deepEqual(await review(second.id, 1), { struggling: true });
	assert.equal((await here(`/api/cards?ids=${second.id}&mode=flip`))[0].learning, 1);
	assert.equal((await here('/api/undo', 'POST', { deck_id: deck.id })).card.id, second.id);
	await review(second.id, 4);
	const done = await stats();
	assert.deepEqual([done.due, done.studied, done.reviewedToday], [0, cards.length, cards.length]);
	assert.equal((await here(`/api/cards?deck_id=${deck.id}&queue=practice&limit=200&mode=flip`)).length, cards.length);
	await assert.rejects(here('/api/undo', 'POST', { deck_id: 'other' }), /Nothing to undo/);

	assert.equal((await here('/api/settings', 'PATCH', { mode: 'type' })).mode, 'type');
	assert.equal((await here('/api/settings')).mode, 'type');
	assert.equal((await ask('/api/settings')).mode, 'flip', 'only here');
	assert.equal(here('/api/dictionary', 'POST', {}), null, 'the server refuses the rest');
	assert.equal(JSON.stringify((await db.execute('SELECT * FROM cards')).rows), before);
});

const natural = (word, reading = '') => call('audio', 'GET', { query: { natural: '', lang: 'Japanese', word, reading } });
const askedFor = (path) => asked.filter(([p]) => p === path);

test('VOICEVOX says words with the accent of the dictionary', async () => {
	assert.deepEqual((await call('voices', 'GET')).body, [{ id: 'voicevox/3', name: 'ずんだもん (ノーマル)', credit: 'VOICEVOX:ずんだもん' }], 'one voice, and none that only sing');
	assert.equal((await natural('図書館', 'としょかん')).status, 200);
	assert.equal(askedFor('/mora_data').at(-1)[1][0].accent, 2);
	assert.equal(askedFor('/synthesis').at(-1)[2].get('speaker'), '3');
	assert.equal((await natural('上手', 'うわて')).status, 200);
	const [flat] = askedFor('/mora_data').at(-1)[1];
	assert.deepEqual([flat.accent, flat.moras.map((m) => m.text).join('')], [3, 'ウワテ'], 'the reading decides, and a flat word has the number of its last sound');
});

test('the voice is loaded before anyone asks, however late the engine starts', async () => {
	const { startVoicevox } = await load('/src/lib/languages/japanese/server/voicevox.ts'), url = process.env.VOICEVOX_URL, said = [], { log } = console;
	console.log = (text) => said.push(text);
	try {
		process.env.VOICEVOX_URL = 'http://127.0.0.1:9';
		const starting = startVoicevox(20), before = askedFor('/synthesis').length;
		for (let i = 0; i < 100 && !said.length; i++) await new Promise((r) => setTimeout(r, 50));
		assert.match(said[0], /No VOICEVOX voice at http:\/\/127\.0\.0\.1:9 yet/);
		process.env.VOICEVOX_URL = url;
		await starting;
		assert.equal(askedFor('/synthesis').length, before + 1);
		assert.match(said[1], /VOICEVOX:ずんだもん is ready/);
	} finally { console.log = log; process.env.VOICEVOX_URL = url; }
});

test('says which voices there are when the chosen one is missing', async () => {
	const { voicevoxVoices } = await load('/src/lib/languages/japanese/server/voicevox.ts'), style = process.env.VOICEVOX_STYLE, said = [], { error } = console;
	console.error = (text) => said.push(text);
	try {
		process.env.VOICEVOX_STYLE = 'zundamon';
		assert.deepEqual([await voicevoxVoices(), await voicevoxVoices()], [[], []]);
		assert.deepEqual(said, ['[voice] VOICEVOX has no voice number zundamon. It has: 2 四国めたん (ノーマル), 0 四国めたん (あまあま), 3 ずんだもん (ノーマル)'], 'once');
	} finally { console.error = error; process.env.VOICEVOX_STYLE = style; }
});

test('a word is made once, and only words from the dictionary are said', async () => {
	const made = askedFor('/synthesis').length;
	await Promise.all([natural('図書館', 'としょかん'), natural('図書館', 'としょかん')]);
	assert.equal(askedFor('/synthesis').length, made);
	assert.equal(readdirSync(join(dir, 'speech', 'wav')).filter((f) => f.endsWith('.wav')).length, 2);
	for (const [word, reading] of [['何でも言って', ''], ['図書館', 'なんでもいって'], ['山田', 'なんでも']]) assert.equal((await natural(word, reading)).status, 404, word + reading);
	assert.equal(askedFor('/synthesis').length, made);
	assert.equal((await natural('山田', 'やまだ')).status, 200, 'names are in a dictionary too');
	assert.equal((await natural('あ')).status, 200, 'and so are letters');
});

test('languages without a voice are spoken by Google, but only words from the dictionary, and each once', async () => {
	const { fetch } = globalThis, asked = [];
	const play = async (word, lang = 'German') => (await call('audio', 'GET', { query: { lang, word } })).status;
	globalThis.fetch = async (url) => { asked.push(new URL(url).searchParams); return new Response('MP3'); };
	try {
		assert.deepEqual(await Promise.all([play('Haus'), play('Haus')]), [200, 200]);
		assert.equal(await play('Haus'), 200);
		assert.deepEqual(asked.map((q) => [q.get('q'), q.get('tl')]), [['Haus', 'de']], 'fetched once');
		for (const [word, lang] of [['Sag irgendwas', 'German'], ['Haus', 'Klingon'], ['なんでもいって', 'Japanese']]) assert.equal(await play(word, lang), 404, word + lang);
		assert.equal(asked.length, 1);
		process.env.ONLINE_VOICE = 'off';
		assert.equal(await play('Hund'), 404);
		delete process.env.ONLINE_VOICE;
		const { LANGUAGES, language } = await load('/src/lib/languages/index.ts'), letters = [];
		for (const l of LANGUAGES) { const t = language(l).writing.tables[0].letters[0]; letters.push(await play(t.word?.replace(/\u0301/g, '') ?? t.name ?? t.letter.split(' ')[0], l)); }
		assert.deepEqual([...new Set(letters)], [200], 'and the letters of every language');
		const names = language('German').writing.tables.flatMap((t) => t.letters.flatMap((l) => l?.name ?? []));
		for (const name of names) await play(name);
		assert.ok(asked.length <= 30, 'no more than 30 new words a minute');
	} finally { globalThis.fetch = fetch; delete process.env.ONLINE_VOICE; }
});

test('visitors are only sent to a safe address to sign up', () => {
	const at = preview.accountsAddress;
	assert.equal(at('https://app.example.com'), 'https://app.example.com');
	assert.equal(at(' https://app.example.com/signup?x=1 '), 'https://app.example.com');
	assert.equal(at('http://localhost:3001/'), 'http://localhost:3001');
	for (const bad of ['', 'app.example.com', 'http://app.example.com', 'http://localhost.example.com', 'javascript:alert(1)']) assert.equal(at(bad), null, bad);
});

test('an address written in another way is still the same address', () => {
	assert.equal(status('/%61pi/decks', 'POST'), 403);
	assert.equal(status('/%61pi/backup'), 403);
	assert.equal(status('/%64ecks'), 303);
	assert.equal(status('/writing/%E7%8C%AB'), 'open');
	assert.equal(preview.pathOf(new URL('http://x/a%2561')), '/a%2561', 'read once, as the router does');
	assert.equal(preview.pathOf(new URL('http://x/%ff')), '/%ff');
});
