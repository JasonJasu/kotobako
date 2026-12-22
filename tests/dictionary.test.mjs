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
