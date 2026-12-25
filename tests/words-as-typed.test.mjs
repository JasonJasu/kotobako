// Whatever way a word is typed, the one that is meant opens, with the meaning people have in mind first.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const MEANINGS = JSON.parse(readFileSync('src/lib/languages/first-meanings.json', 'utf8'));
let db;
const look = async (word, lang) => (await call('dictionary', 'GET', { query: { word, lang } })).body;
const words = async (lang, typed) => Object.fromEntries(await Promise.all(typed.map(async (w) => [w, (await look(w, lang)).word])));
const entry = (word, pos, ...glosses) => JSON.stringify({ word, pos, senses: glosses.map((gloss) => ({ glosses: [gloss] })) });
const formOf = (word, base, pos = 'verb') => JSON.stringify({ word, pos, senses: [{ glosses: [`form of ${base}`], form_of: [{ word: base }] }] });

before(async () => {
	db = await openDatabase();
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const add = (lang, rows, levels) => Promise.all([importPack(`wiktionary-${lang.toLowerCase()}`, [{ format: 'wiktionary', path: dictFile(`${lang}-typed.gz`, rows.join('\n')) }])]).then(async () => {
		const dict = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
		for (const [word, level] of Object.entries(levels)) await dict.execute({ sql: 'INSERT INTO levels (language,word,level,place,pack) VALUES (?,?,?,1,?)', args: [lang, word, level, 'test'] });
	});
	await add('German', [entry('Zimmer', 'noun', 'room'), entry('zimmern', 'verb', 'to do carpentry', 'to timber', 'to build', 'to make', 'to knock together'), formOf('zimmer', 'zimmern'), entry('heiß', 'adj', 'hot'), entry('heißen', 'verb', 'to be called', 'to mean', 'to bid', 'to order', 'to be'), formOf('heiß', 'heißen'),
		entry('machen', 'verb', 'to make', 'to do', 'to cause'), formOf('macht', 'machen'), entry('Macht', 'noun', 'power'), entry('weil', 'conj', 'because'), entry('Weile', 'noun', 'a while'), formOf('Weil', 'Weile', 'noun'), entry('auf jeden Fall', 'phrase', 'in any case'), entry('CD', 'noun', 'compact disc')],
	{ Zimmer: 1, heiß: 1, heißen: 1, machen: 1, Macht: 3, weil: 1 });
	await add('English', [entry('market', 'noun', 'a place to buy and sell', 'a trade'), entry('marketing', 'noun', 'the promotion of products'), formOf('marketing', 'market'), entry('try', 'verb', 'to attempt', 'to test'), entry('trying', 'adj', 'annoying'), formOf('trying', 'try'), entry('yes', 'intj', 'a word of agreement'), entry('ye', 'pron', 'you'), formOf('yes', 'ye'),
		entry('judgment', 'noun', 'The act of judging.'), entry('judgement', 'noun', 'Alternative spelling of judgment.'), entry('moist', 'adj', 'slightly wet'), entry('Moist', 'name', 'A city in Nowhere.')],
	{ market: 1, marketing: 3, try: 1, trying: 5, yes: 1, moist: 3 });
	await add('Spanish', [entry('constructor', 'noun', 'builder'), entry('Perú', 'name', 'Peru (a country in South America)'), entry('probar', 'verb', 'to prove', MEANINGS.Spanish.probar)], { constructor: 2 });
	await add('Russian', [entry('радиус', 'noun', 'radius'), entry('выезд', 'noun', 'departure'), entry('батальон', 'noun', 'battalion')], {});
	await add('Ukrainian', [entry('варіант', 'noun', 'variant'), entry('мільйон', 'noun', 'million'), entry('сьогодні', 'adv', 'today')], {});
});
after(cleanup);

test('German nouns without their capital, and adjectives that look like a verb', async () => {
	assert.deepEqual(await words('German', ['zimmer', 'heiß', 'macht', 'Weil', 'auf jeden fall', 'Auf jeden Fall', 'cd']), { zimmer: 'Zimmer', heiß: 'heiß', macht: 'machen', Weil: 'weil', 'auf jeden fall': 'auf jeden Fall', 'Auf jeden Fall': 'auf jeden Fall', cd: 'CD' });
});

test('English words that also look like a form of another', async () => {
	assert.deepEqual(await words('English', ['marketing', 'trying', 'yes', 'Moist']), { marketing: 'marketing', trying: 'try', yes: 'yes', Moist: 'moist' });
	assert.equal((await look('judgement', 'English')).translation, 'Alternative spelling of judgment: The act of judging.', 'another spelling says what it means');
	const { extractWords } = await load('/src/lib/server/article.ts');
	assert.deepEqual((await extractWords('They are marketing it well.', 'English')).map((w) => w.word).filter((w) => w.startsWith('market')), ['market'], 'in a text, it is the verb');
});

test('any word can be looked up, also those that mean something to JavaScript', async () => {
	assert.equal((await look('constructor', 'Spanish')).translation, 'builder');
	assert.equal((await look('peru', 'Spanish')).word ?? (await look('peru', 'Spanish')).matches[0].word, 'Perú');
});

test('Cyrillic words in Latin letters', async () => {
	const found = async (typed, lang) => { const d = await look(typed, lang); return d.word ?? d.matches?.[0]?.word; };
	const typed = [['radius', 'Russian', 'радиус'], ['vyezd', 'Russian', 'выезд'], ['batalyon', 'Russian', 'батальон'], ['variant', 'Ukrainian', 'варіант'], ['milyon', 'Ukrainian', 'мільйон'], ['sohodni', 'Ukrainian', 'сьогодні']];
	for (const [text, lang, word] of typed) assert.equal(await found(text, lang), word, text);
});

test('Japanese romaji and kana that can be read in two ways', async () => {
	const { searchRomaji, baseForm, readTheSame } = await load('/src/lib/languages/japanese/server/search.ts'), dict = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
	const add = async (id, word, reading, sense, common = 1) => {
		await dict.execute({ sql: "INSERT INTO entries (id,pack,language,word,word_class,common,senses,examples) VALUES (?,'jmdict','Japanese',?,'noun',?,?,'[]')", args: [id, word, common, JSON.stringify([sense])] });
		for (const form of new Set([word, reading])) await dict.execute({ sql: "INSERT INTO forms (language,form,rank,entry_id,reading,pack) VALUES ('Japanese',?,5,?,?,'jmdict')", args: [form, id, reading] });
	};
	let id = 900000; for (const [w, r, s] of [['今夜', 'こんや', 'tonight'], ['翻訳', 'ほんやく', 'translation'], ['続く', 'つづく', 'to continue'], ['気をつける', 'きをつける', 'to be careful'], ['下', 'した', 'below'], ['じゃんけん', 'じゃんけん', 'rock-paper-scissors'], ['する', 'する', 'to do']]) await add(id++, w, r, s);
	for (const [typed, word] of [['konya', '今夜'], ['honyaku', '翻訳'], ['tsuzuku', '続く'], ['kiotsukeru', '気をつける']]) assert.equal((await searchRomaji(typed))[0]?.word, word, typed);
	assert.equal(await baseForm('じゃんけんしました', true, true), 'じゃんけん');
	assert.deepEqual((await readTheSame('した', 'する')).map((w) => w.word), ['下']);
});

test('the meanings found through example sentences come first, and only where the dictionary has them', async () => {
	assert.equal((await look('probar', 'Spanish')).translation, MEANINGS.Spanish.probar);
	const { arranged } = await load('/src/lib/server/entries.ts'), row = (...senses) => ({ word: 'x', word_class: 'noun', rank: 0, jlpt: null, reading: null, senses: JSON.stringify(senses) });
	assert.equal(arranged('Spanish', 'probar', [row('to prove', 'to taste')])[0].senses, '["to prove","to taste"]');
	assert.ok(Object.keys(MEANINGS).length === 9 && Object.values(MEANINGS).every((m) => Object.values(m).every((s) => typeof s === 'string' && s)));
});
