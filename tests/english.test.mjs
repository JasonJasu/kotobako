import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

let deck, db;
const look = async (word, entry) => (await call('dictionary', 'GET', { query: { word, lang: 'English', ...(entry && { entry }) } })).body;
before(async () => {
	db = await openDatabase();
	await db.execute("INSERT INTO decks (id,name,language) VALUES ('en','English','English')");
	deck = 'en';
	const entry = (word, pos, glosses, forms = []) => ({ word, pos, senses: glosses.map((g) => ({ glosses: [g] })), forms: forms.map((form) => ({ form, tags: ['x'] })) });
	const formOf = (word, base) => ({ word, pos: 'verb', senses: [{ glosses: [`form of ${base}`], form_of: [{ word: base }] }] });
	const rows = [entry('go', 'verb', ['to move', 'to leave'], ['went', 'going']), formOf('went', 'go'), formOf('went', 'wend'), formOf('went', 'wend'), entry('wend', 'verb', ['to turn']), entry('went', 'noun', ['a path']),
		entry('build', 'verb', ['to make'], ['building']), formOf('building', 'build'), entry('building', 'noun', ['a house or tower']),
		entry('three', 'other', ['3'], ['free']), formOf('free', 'three'), entry('free', 'adj', ['not in prison']),
		entry('walk', 'verb', ['to go on foot'], ['walked']), formOf('walked', 'walk')];
	const d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('wiktionary-english', [{ format: 'wiktionary', path: dictFile('en.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
});
after(cleanup);

test('a form leads to the word it comes from, and its own entry stays reachable', async () => {
	for (const word of ['went', 'Went']) {
		const d = await look(word);
		assert.deepEqual([d.word, d.originalWord], ['go', word]);
		const own = await look('went', d.own_entry);
		assert.deepEqual([own.word, own.meaning, own.form_of], ['went', 'a path', ['go']]);
	}
	const walked = await look('walked');
	assert.deepEqual([walked.word, walked.own_entry], ['walk', undefined]);
});

test('a form with an everyday meaning of its own keeps it', async () => {
	const d = await look('building');
	assert.deepEqual([d.word, d.form_of], ['building', ['build']]);
	assert.deepEqual([(await look('free')).word, (await look('free')).form_of], ['free', []], 'not three');
	assert.deepEqual([(await look('go')).word, (await look('go')).originalWord], ['go', undefined]);
});

test('either can be saved as a card', async () => {
	const { own_entry } = await look('went');
	assert.equal((await call('dictionary', 'POST', { body: { word: 'went', deck_id: deck } })).body.word, 'go');
	assert.equal((await call('dictionary', 'POST', { body: { word: 'went', deck_id: deck, entry: own_entry } })).body.word, 'went');
});
