import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const look = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese' } })).body;
before(async () => {
	await openDatabase();
	const sense = (text, misc = [], field = [], dialect = []) => ({ partOfSpeech: ['n'], misc, field, dialect, gloss: text.split('; ').map((t) => ({ text: t })), examples: [] });
	const entry = (id, kana, ...senses) => JSON.stringify({ id: String(id), kanji: [], kana: [{ common: true, text: kana, tags: [], appliesToKanji: ['*'] }], sense: senses });
	const lines = ['{', '"tags": {"hon":"honorific","ksb":"Kansai-ben","comp":"computing","music":"music","food":"food, cooking"},', '"words": [',
		entry(1, 'めしあがる', sense('to eat; to drink', ['hon'])) + ',',
		entry(2, 'めっちゃ', sense('very', ['sl', 'uk'], [], ['ksb']), sense('messy')) + ',',
		entry(3, 'おんがく', sense('music')) + ',', entry(4, 'ふが', sense('fugue', [], ['music'])) + ',', entry(5, 'だし', sense('stock', ['company'], ['food'])), ']}'];
	const d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('jmdict', [{ format: 'jmdict', path: dictFile('jm.gz', lines.join('\n')) }]);
});
after(cleanup);

test('Japanese meanings say when a word is used', async () => {
	assert.deepEqual([(await look('めしあがる')).meaning, (await look('めしあがる')).translation], ['(respectful) to eat; to drink', '(respectful) to eat; to drink']);
	assert.equal((await look('めっちゃ')).meaning, '1. (slang, Kansai dialect) very\n2. messy');
	assert.equal((await look('だし')).meaning, '(food) stock');
});

test('labels stay out of searching by meaning', async () => {
	const { searchEnglish } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual((await searchEnglish('music', 'Japanese')).map((m) => m.word), ['おんがく']);
	const [eat] = await searchEnglish('eat', 'Japanese');
	assert.deepEqual([eat.word, eat.exact], ['めしあがる', true]);
	assert.deepEqual(await searchEnglish('slang', 'Japanese'), []);
});
