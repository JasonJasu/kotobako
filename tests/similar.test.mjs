import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installJapanese, installSimilar, load, openDatabase } from './setup.mjs';

let db;
const look = async (word, entry) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese', ...(entry && { entry }) } })).body;
const reading = async (word, r) => { const d = await look(word); return d.reading === r ? d : look(word, d.others.find((o) => o.reading === r).entry_id); };
const names = (list) => list.map((w) => w.word);
before(async () => { db = await openDatabase(); await installJapanese(); });
after(cleanup);

test('opposites come with the dictionary, from either word', async () => {
	const sweet = (await look('甘い')).similar;
	assert.deepEqual(sweet.opposites.map((w) => w.reading), ['からい']);
	assert.deepEqual(names(sweet.see_also), ['猫'], 'words the dictionary lacks are left out');
	assert.deepEqual(names((await reading('辛い', 'からい')).similar.opposites), ['甘い']);
	assert.deepEqual((await reading('辛い', 'つらい')).similar.opposites, [], 'not the other reading');
	assert.deepEqual(sweet.words, []);
});

test('everyday opposites need no add-on', async () => {
	assert.deepEqual(names((await look('下手')).similar.opposites), ['上手']);
	assert.deepEqual((await reading('上手', 'うわて')).similar.opposites, [], 'not the other reading');
});

test('similar words share a meaning, common ones first', async () => {
	assert.equal(await installSimilar(), 9);
	const dict = await (await load('/src/lib/server/dictionaries.ts')).getDictDB();
	await dict.execute("UPDATE entries SET jlpt=5 WHERE word='怠い'");
	const { similar } = await reading('辛い', 'つらい');
	assert.deepEqual(names(similar.words), ['痛い']);
	assert.equal(similar.words[0].translation, 'painful', 'the meaning they share');
	assert.deepEqual(names(similar.more), ['苦痛']);
	assert.deepEqual((await reading('辛い', 'からい')).similar.words, []);
	assert.deepEqual(names((await look('怠い')).similar.opposites), []);
	assert.deepEqual(names((await look('断固')).similar.opposites), ['怠い'], 'not 食べる, which is a verb');
	assert.equal((await look('猫')).similar.words.length, 0, 'no meaning in common');
});

test('searches find their entry again after a dictionary update', async () => {
	const now = Math.floor(Date.now() / 1000);
	for (const ago of [0, 2]) await db.execute({ sql: "INSERT INTO searches (language,word,reading,translation,entry_id,searched_at) VALUES ('Japanese','辛い','つらい','x',999999,?)", args: [now - ago * 86400] });
	const id = (await reading('辛い', 'つらい')).entry_id;
	assert.equal((await call('searches', 'GET', { query: { language: 'Japanese' } })).body.searches[0].entry_id, id);
	assert.equal((await call('searches/worth-saving', 'GET', { query: { language: 'Japanese' } })).body[0].entry_id, id);
});
