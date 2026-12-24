import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const look = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'German' } })).body;
let deck;
before(async () => {
	await openDatabase();
	const noun = (word, g, plural, ...glosses) => ({ word, pos: 'noun', senses: glosses.map((x) => ({ glosses: [x] })), sounds: [{ ipa: '/x/' }], head_templates: [{ expansion: `${word} ${g} (strong)` }], forms: plural ? [{ form: plural, tags: ['plural'] }] : [] });
	const entry = (word, pos, glosses, forms = []) => ({ word, pos, senses: glosses.map((x) => ({ glosses: [x] })), forms: forms.map((form) => ({ form, tags: ['x'] })) });
	const stub = (word, pos, gloss, base) => ({ word, pos, senses: [{ glosses: [gloss], form_of: [{ word: base }] }] });
	const rows = [noun('Haus', 'n', 'Häuser', 'house, building', 'dynasty'), entry('hausen', 'verb', ['to dwell'], ['haus']), noun('Bett', 'n', 'Betten', 'bed'), noun('Krankenhaus', 'n', 'Krankenhäuser', 'hospital'), noun('Leute', 'pl', '', 'people'),
		noun('Teil', 'm or n', 'Teile', 'part'), noun('Arbeit', 'f', 'Arbeiten', 'work'), noun('Zeit', 'f', 'Zeiten', 'time'), noun('Karte', 'f', 'Karten', 'card'), entry('fahren', 'verb', ['to go, to drive'], ['fuhr']),
		entry('machen', 'verb', ['to make', 'to do', 'to matter'], ['macht']), noun('Macht', 'f', 'Mächte', 'power'), entry('schon', 'adv', ['already']), entry('schön', 'adj', ['beautiful, lovely']), entry('groß', 'adj', ['big']),
		entry('aufstehen', 'verb', ['to get up'], ['steht auf', 'werde aufstehen']), entry('essen', 'verb', ['to eat']), noun('Essen', 'n', '', 'food'), noun('Bank', 'f', 'Bänke', 'bench'), noun('Bank', 'f', 'Banken', 'bank (financial institution)'),
		noun('Lehrer', 'm', 'Lehrer', 'teacher'), entry('gerade', 'adj', ['even']), entry('gerade', 'adv', ['now']), entry('gar', 'adj', ['cooked']), entry('gar', 'adv', ['at all']), entry('Deutschland', 'name', ['Germany (a country in Central Europe)']), entry('Müller', 'name', ['a surname']), noun('Strass', 'm', 'Strasse', 'rhinestone', 'b'), entry('sein', 'verb', ['forms the perfect', 'to exist'], ['war']), entry('sein', 'det', ['his']), entry('ich', 'pron', ['I'], ['mich', 'dich']), entry('du', 'pron', ['you'], ['mich']),
		stub('mich', 'pron', 'accusative of ich: me', 'ich'), stub('seine', 'det', 'plural', 'sein'), stub('das', 'article', 'neuter singular of der: the', 'der'), entry('das', 'pron', ['who, that']), entry('der', 'article', ['masculine article']),
		{ ...stub('Strasse', 'noun', 'Switzerland and Liechtenstein standard spelling of Straße', ''), senses: [{ glosses: ['Switzerland and Liechtenstein standard spelling of Straße'], alt_of: [{ word: 'Straße' }] }] }, noun('Straße', 'f', 'Straßen', 'street'),
		{ ...noun('Tag', 'm', 'Tage', 'day', 'daylight', 'era', 'c', 'd') }, noun('Tage', 'pl', '', 'period'), entry('führen', 'verb', ['to lead', 'b', 'c', 'd', 'e'], ['führt']), entry('fahren', 'verb', ['a', 'b', 'c', 'd', 'e', 'f'], ['führt']), { ...noun('Lehrerin', 'f', 'Lehrerinnen'), senses: [{ glosses: ['female equivalent of Lehrer'], form_of: [{ word: 'Lehrer' }] }] }];
	const d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('wiktionary-german', [{ format: 'wiktionary', path: dictFile('de.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
	deck = (await call('decks', 'POST', { body: { name: 'Deutsch', language: 'German' } })).body.id;
});
after(cleanup);

test('nouns come with their article and plural', async () => {
	assert.equal((await look('Haus')).reading, 'das Haus, die Häuser · /x/');
	assert.equal((await look('Leute')).reading, 'die Leute (plural) · /x/');
	assert.equal((await look('Teil')).reading, 'der/das Teil, die Teile · /x/');
	assert.equal((await look('schön')).reading, null);
	assert.equal((await look('Bank')).translation, 'bank (financial institution)', 'the everyday one first');
	assert.equal((await look('Lehrerin')).meaning, 'teacher (female)');
});

test('finds forms, missing capitals and spellings without umlauts', async () => {
	const expected = { Häuser: 'Haus', häuser: 'Haus', haus: 'Haus', macht: 'machen', Macht: 'Macht', fuhr: 'fahren', schoen: 'schön', gross: 'groß', Haeuser: 'Haus', hauser: 'Haus', schon: 'schon', 'steht auf': 'aufstehen', Schon: 'schon', strasse: 'Straße', Tage: 'Tag', führt: 'führen' };
	const found = {};
	for (const word of Object.keys(expected)) found[word] = (await look(word)).word;
	assert.deepEqual(found, expected);
	assert.deepEqual((await look('schon')).alike.map((w) => w.word), ['schön']);
	assert.deepEqual((await look('macht')).alike.map((w) => w.word), ['Macht']);
	assert.deepEqual((await look('essen')).alike.map((w) => w.word), ['Essen']);
});

test('pronouns and small words keep their own meaning', async () => {
	const meaning = async (word) => (await look(word)).translation;
	assert.deepEqual([await meaning('mich'), await meaning('seine'), await meaning('das'), await meaning('sein')], ['accusative of ich: me', 'form of sein: his, its', 'neuter singular of der: the', 'to be']);
	assert.equal(await meaning('der'), 'the');
	const gerade = await look('gerade');
	assert.deepEqual([gerade.translation, gerade.others.map((o) => o.translation), await meaning('gar')], ['right now; just now; exactly', ['even'], 'at all']);
	assert.equal(await meaning('Deutschland'), 'Germany (a country in Central Europe)');
	assert.ok((await look('Müller')).error);
	assert.ok((await look('Tage')).own_entry, 'the rare word stays one click away');
});

test('splits long words', async () => {
	const parts = async (word) => (await look(word)).parts.map((p) => p.word);
	assert.deepEqual(await parts('Krankenhausbett'), ['Krankenhaus', 'Bett']);
	assert.deepEqual(await parts('Krankenhausbetten'), ['Krankenhaus', 'Bett']);
	assert.deepEqual(await parts('Arbeitszeit'), ['Arbeit', 'Zeit']);
	assert.deepEqual(await parts('Fahrkarte'), ['fahren', 'Karte']);
	assert.deepEqual(await parts('Quatschwort'), []);
});

test('English search, word lists and typed answers', async () => {
	assert.equal((await look('house')).matches[0].word, 'Haus');
	assert.equal((await look('to drive')).matches[0].word, 'fahren');
	const { body } = await call('import', 'POST', { body: { words: 'steht auf, Häuser', deck_id: deck } });
	assert.deepEqual(body.trim().split('\n\n').map((e) => JSON.parse(e.slice(6)).word), ['aufstehen', 'Haus', undefined]);
	const { isCorrect } = await load('/src/lib/answer.ts');
	for (const typed of ['Haus', 'haus', 'das Haus']) assert.ok(isCorrect(typed, ['Haus'], 'German'), typed);
	assert.ok(isCorrect('schoen', ['schön'], 'German') && isCorrect('gross', ['groß'], 'German') && !isCorrect('schon', ['schön'], 'German') && !isCorrect('das', ['Haus'], 'German'));
});

test('puts split verbs together in articles', async () => {
	const { id } = (await call('decks', 'POST', { body: { name: 'Artikel', language: 'German' } })).body;
	const words = async (text) => (await call('article', 'POST', { body: { text, deck_id: id } })).body.words.map((w) => w.word);
	const stands = async (text) => (await words(text)).includes('aufstehen');
	for (const text of ['Er steht um sieben Uhr auf.', 'Steht er heute auf?', 'Er steht auf, weil es hell ist.', 'Er steht auf und isst.', 'Er steht früher auf als du.', 'Er steht vom Bett auf.', 'Er steht auf zu essen.']) assert.ok(await stands(text), text);
	for (const text of ['Er steht auf dem Haus.', 'Er steht. Auf!', 'Es steht auf und ab.', 'Er steht von klein auf.']) assert.ok(!(await stands(text)), text);
	assert.ok(!(await words('Sie geht und steht jetzt auf.')).includes('stehen'));
	const { keyWords } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual(await keyWords(['Er steht im Bett auf.'], 'Bett', 'German'), ['aufstehen']);
});

test('words for women have a meaning of their own, and examples are sentences', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const woman = (word, gloss, base) => ({ word, pos: 'noun', senses: [{ glosses: [gloss], form_of: [{ word: base }] }] });
	const rows = [{ word: 'Freund', pos: 'noun', senses: [{ glosses: ['friend'] }, { glosses: ['boyfriend'] }, { glosses: ['relative'] }], forms: [{ form: 'Freundin', tags: ['feminine'] }] }, woman('Freundin', 'female equivalent of Freund', 'Freund'), woman('Lehrerin', 'female equivalent of Lehrer (“teacher”)', 'Lehrer'),
		{ word: 'Tourist', pos: 'noun', senses: [{ glosses: ['tourist (male or of unspecified gender)'] }] }, woman('Touristin', 'female equivalent of Tourist', 'Tourist'), { word: 'aufhören', pos: 'verb', senses: [{ glosses: ['to listen up'], raw_glosses: ['(obsolete) to listen up'] }, { glosses: ['to stop'] }] }];
	await importPack('wiktionary-german', [{ format: 'wiktionary', path: dictFile('de2.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
	const found = {}; for (const w of ['Freundin', 'Lehrerin', 'Touristin', 'aufhören']) { const d = await look(w); found[w] = [d.word, d.translation]; }
	assert.deepEqual(found, { Freundin: ['Freundin', 'friend (female); girlfriend'], Lehrerin: ['Lehrerin', 'teacher (female)'], Touristin: ['Touristin', 'tourist (female)'], aufhören: ['aufhören', 'to stop'] });
	const { extractWords } = await load('/src/lib/server/article.ts');
	assert.deepEqual((await extractWords('Lehrerin.', 'German')).map((w) => w.translation), ['teacher (female)']);
	// Installs from before lists were left out still have them
	const db = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
	await db.execute({ sql: "UPDATE entries SET examples=? WHERE word='Tourist'", args: [JSON.stringify([{ text: 'Holonym: Gruppe' }, { text: 'Coordinate terms: Gast' }, { text: 'Ein Tourist kommt.', en: 'A tourist is coming.' }])] });
	assert.deepEqual((await look('Tourist')).examples, ['Ein Tourist kommt.\nA tourist is coming.']);
});
