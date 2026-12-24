import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, installJapanese, load, openDatabase } from './setup.mjs';

let db, deck, lookup, dicts;
before(async () => {
	db = await openDatabase();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	dicts = await installJapanese();
	lookup = await load('/src/lib/server/lookup.ts');
});
after(cleanup);

test('finds inflected words by their dictionary form', async () => {
	assert.equal((await lookup.lookup('食べている', 'Japanese')).word, '食べる');
	assert.equal((await lookup.lookup('行きます', 'Japanese')).word, '行く');
	assert.equal(await lookup.lookup('不審車', 'Japanese'), null, 'must not shrink to 不審');
});

test('keeps homographs apart', async () => {
	const top = await lookup.lookup('上手', 'Japanese');
	assert.equal(top.reading, 'じょうず');
	assert.equal((await lookup.lookup('上手', 'Japanese', top.others[0].entry_id)).reading, 'うわて');
});

test('searches in English', async () => {
	assert.equal((await lookup.searchEnglish('cat', 'Japanese'))[0].word, '猫');
	assert.equal((await lookup.searchEnglish('to eat', 'Japanese'))[0].word, '食べる');
	assert.deepEqual(await lookup.searchEnglish('"*(', 'Japanese'), []);
});

test('finds article words, compounds included', async () => {
	const { extractWords } = await load('/src/lib/server/article.ts');
	const words = await extractWords('図書館で不審者を見た。昼食を食べた。', 'Japanese');
	assert.deepEqual(words.map((w) => w.word), ['図書館', '不審者', '昼食', '食べる']);
	assert.equal(words[3].sentence, '昼食を食べた。');
});

test('imports a word list and reports what it could not find', async () => {
	const { body } = await call('import', 'POST', { body: { words: '食べている 食べる 不審車', deck_id: deck } });
	const events = body.trim().split('\n\n').map((e) => JSON.parse(e.slice(6)));
	assert.deepEqual(events.map((e) => e.status), ['done', 'skipped', 'not_found', 'complete']);
});

test('importing adds another reading of a word, but not the same one twice', async () => {
	const id = (await call('decks', 'POST', { body: { name: 'Imports', language: 'Japanese' } })).body.id;
	const add = async (words) => (await call('import', 'POST', { body: { words, deck_id: id } })).body.trim().split('\n\n').map((e) => JSON.parse(e.slice(6))).slice(0, -1);
	const readings = async () => (await call('cards', 'GET', { query: { deck_id: id } })).body.filter((c) => c.word === '辛い').map((c) => c.reading).sort();
	assert.deepEqual((await add('辛い（つらい） 辛い（つらい） 食べる(たべる)')).map((e) => e.status), ['done', 'skipped', 'done']);
	assert.deepEqual(await readings(), ['つらい']);
	// Without a reading it is the usual one
	const found = (await call('article', 'POST', { body: { text: 'このカレーは辛い。', deck_id: id } })).body;
	assert.deepEqual(found.words.filter((w) => w.word === '辛い').map((w) => w.reading), ['からい']);
	const { word, entry_id } = found.words.find((w) => w.word === '辛い');
	const put = async () => (await call('article', 'PUT', { body: { words: [{ word, entry_id }], deck_id: id } })).body.added;
	assert.deepEqual([await put(), await put()], [1, 0]);
	assert.deepEqual(await readings(), ['からい', 'つらい']);
	assert.equal((await add('辛い'))[0].status, 'skipped');
	const [wrong] = await add('辛い（にがい）');
	assert.deepEqual([wrong.status, wrong.word, wrong.suggestions.sort()], ['not_found', '辛い（にがい）', ['辛い（からい）', '辛い（つらい）']]);
	// One entry with two readings is one word
	await add('日本');
	await db.execute({ sql: "UPDATE cards SET reading='にっぽん' WHERE word='日本' AND deck_id=?", args: [id] });
	assert.equal((await add('日本'))[0].status, 'skipped');
});

test('hides known words from articles until they are unmarked', async () => {
	const known = async () => (await call('article', 'POST', { body: { text: '猫', deck_id: deck } })).body.words[0].known;
	assert.equal(await known(), false);
	await call('known', 'POST', { body: { words: ['猫'], deck_id: deck, known: true } });
	assert.equal(await known(), true);
	await call('known', 'POST', { body: { words: ['猫'], deck_id: deck, known: false } });
	assert.equal(await known(), false);
});

test('a corrupt download leaves the installed dictionary intact', async () => {
	const { readFileSync, writeFileSync } = await import('node:fs');
	const path = dictFile('bad.gz', '{"id":"1"}'.repeat(100));
	writeFileSync(path, readFileSync(path).subarray(0, 20));
	await assert.rejects(dicts.importPack('jmdict', [{ format: 'jmdict', path }]));
	assert.ok(await lookup.lookup('猫', 'Japanese'));
});

test('a word the dictionary lacks is split into the words inside it', async () => {
	const { status, body } = await call('dictionary', 'GET', { query: { word: '図書館猫', lang: 'Japanese' } });
	assert.equal(status, 404);
	assert.deepEqual(body.parts.map((p) => p.word), ['図書館', '猫']);
	assert.ok(body.parts.every((p) => p.entry_id && p.translation));
	const { wordParts } = await load('/src/lib/languages/japanese/server/text.ts');
	assert.deepEqual((await wordParts('図書館で昼食を食べた')).map((p) => p.word), ['図書館', '昼食', '食べる']);
	assert.deepEqual((await wordParts('食べて行く')).map((p) => p.word), ['食べる', '行く']);
	assert.deepEqual(await wordParts('ぬぬぬ'), []);
	assert.deepEqual(await wordParts('レスタラン'), []);
});

test('suggests words when any one character is wrong, missing or extra', async () => {
	assert.ok((await lookup.suggest('国書館', 'Japanese')).includes('図書館'));
	assert.ok((await lookup.suggest('図書感', 'Japanese')).includes('図書館'));
	assert.ok((await lookup.suggest('としゅかん', 'Japanese')).includes('としょかん'));
	assert.ok((await lookup.suggest('とょしかん', 'Japanese')).includes('としょかん'), 'swapped');
	assert.equal((await lookup.suggest('べんきょ', 'Japanese'))[0], 'べんきょう');
	assert.ok((await lookup.suggest('をてあらい', 'Japanese')).includes('おてあらい'));
	assert.ok((await lookup.suggest('てあらい', 'Japanese')).includes('おてあらい'));
	assert.ok((await lookup.suggest('ととしょかん', 'Japanese')).includes('としょかん'));
});

test('lists longer words with the text in them, wherever it is', async () => {
	const words = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese' } })).body.containing.map((w) => w.word);
	assert.deepEqual(await words('書館'), ['図書館']);
	assert.deepEqual(await words('不審'), ['不審者'], 'not the word itself');
	assert.deepEqual(await words('しょかん'), ['図書館'], 'by reading');
	assert.deepEqual(await words('ね'), []);
	assert.deepEqual(await lookup.suggest('不明', 'Japanese'), [], 'no wild guesses for two kanji');
});

test('Japanese is looked up as Japanese whatever the deck is', async () => {
	const find = async (word, lang) => (await call('dictionary', 'GET', { query: { word, lang } })).body;
	assert.deepEqual([(await find('食べました', 'English')).word, (await find('猫', 'English')).language], ['食べる', 'Japanese']);
	assert.equal(await lookup.typedLanguage('猫', 'Chinese'), 'Chinese');
	assert.equal(await lookup.typedLanguage('ねこ', 'Chinese'), 'Japanese');
	assert.equal(await lookup.typedLanguage('cat', 'English'), 'English');
});
