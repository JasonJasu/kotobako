import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installJapanese, installNames, load, openDatabase } from './setup.mjs';

let db, deck;
const look = async (word, lang = 'Japanese') => (await call('dictionary', 'GET', { query: { word, lang } })).body;
before(async () => {
	db = await openDatabase();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	await installJapanese();
});
after(cleanup);

test('works without the name dictionary', async () => {
	const miss = await look('山田');
	assert.deepEqual([miss.code, miss.names], ['not_found', []]);
});

test('finds names, the usual reading first', async () => {
	assert.equal(await installNames(), 5);
	const found = await look('山田');
	assert.equal(found.code, 'name');
	assert.deepEqual(found.names.map((n) => n.reading), ['やまだ', 'くまだ']);
	assert.deepEqual(found.names[0].kinds, ['place', 'surname']);
	assert.deepEqual((await look('やまだ')).names.map((n) => n.word), ['山田', '山多'], 'by reading, the well-known spelling first');
	assert.equal((await look('とよた')).names[0].word, 'トヨタ');
	assert.equal((await look('yamada')).names[0].word, '山田');
	assert.equal((await look('山田', 'English')).names.length, 2);
});

test('names stay out of the ordinary words', async () => {
	const cat = await look('猫');
	assert.deepEqual([cat.word, cat.reading, cat.names[0].reading], ['猫', 'ねこ', 'ねこ']);
	const { extractWords, wordParts } = await load('/src/lib/server/article.ts');
	assert.deepEqual((await extractWords('山田は猫。', 'Japanese')).map((w) => w.word), ['猫']);
	assert.deepEqual((await wordParts('山田は猫')).map((p) => [p.word, !!p.name]), [['山田', true], ['猫', false]]);
	const { suggest } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual(await suggest('トヨダ', 'Japanese'), []);
});

test('saves a name with the chosen reading', async () => {
	const save = (body) => call('dictionary', 'POST', { body: { deck_id: deck, ...body } });
	assert.equal((await save({ word: '山田', name: 'くまだ' })).status, 200);
	assert.equal((await save({ word: '山田', name: 'やまだ' })).status, 200);
	assert.equal((await save({ word: '山田' })).body.already, true, 'without a reading, the usual one');
	assert.equal((await save({ word: '山田', name: 'かわだ' })).status, 404);
	const cards = (await db.execute("SELECT reading, translation FROM cards WHERE word='山田' ORDER BY rowid")).rows;
	assert.deepEqual(cards.map((c) => c.translation), ['Kumada (surname)', 'Yamada (place, surname)']);
});

test('the name dictionary can be removed again', async () => {
	const d = await load('/src/lib/server/dictionaries.ts');
	assert.deepEqual(await d.installedLanguages(), ['Japanese']);
	await d.removePack('jmnedict');
	assert.deepEqual((await look('山田')).names, []);
	assert.equal((await look('猫')).word, '猫');
});
