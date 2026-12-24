// A form of two words opens the one people use
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

let db;
const entry = (word, pos, meanings, examples = []) => JSON.stringify({ word, pos, senses: Array.from({ length: meanings }, (_, i) => ({ glosses: [`${word} ${i + 1}`], ...(!i && { examples: examples.map((text) => ({ text })) }) })) });
const look = async (lang, word) => (await call('dictionary', 'GET', { query: { word, lang } })).body;
const leadsTo = async (lang, expected, why) => { const found = {}; for (const w of Object.keys(expected)) found[w] = (await look(lang, w)).word; assert.deepEqual(found, expected, why); };

before(async () => {
	await openDatabase();
	db = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	// Verbs have the longest entries, which is what decided before
	await importPack('wiktionary-spanish', [{ format: 'wiktionary', path: dictFile('es.gz', [
		entry('casa', 'noun', 2, ['La casa es grande.', 'Mi casa.', 'Una casa.']), entry('casar', 'verb', 8), entry('habla', 'noun', 2), entry('hablar', 'verb', 6, ['Quiero hablar.', 'Hablar bien.', 'No hablar.']),
		entry('ocasión', 'noun', 2, ['Una ocasión.', 'La ocasión.']), entry('ocasionar', 'verb', 5), entry('paso', 'noun', 3, ['Un paso.', 'Paso a paso.']), entry('pasar', 'verb', 9, ['Va a pasar.']),
		entry('hija', 'noun', 1, ['Mi hija.']), entry('hijo', 'noun', 4, ['Un hijo.', 'El hijo.', 'Su hijo.', 'Mi hijo.']), entry('mío', 'pron', 1), entry('miar', 'verb', 4)
	].join('\n')) }]);
	const forms = { casas: ['casa', 'casar'], hablas: ['habla', 'hablar'], ocasiones: ['ocasión', 'ocasionar'], pasas: ['paso', 'pasar'], hijas: ['hijo', 'hija'], mías: ['mío', 'miar'] };
	for (const [form, words] of Object.entries(forms)) for (const word of words) for (let i = 0; i < 2; i++) await db.execute({ sql: 'INSERT INTO inflections VALUES (?,?,?,?)', args: ['Spanish', form, word, 'wiktionary-spanish'] });
});
after(cleanup);

test('by the example sentences, without a list of levels', async () => {
	await leadsTo('Spanish', { casas: 'casa', hablas: 'hablar', ocasiones: 'ocasión', pasas: 'pasar', hijas: 'hija' });
	const { originalWord, form_of } = await look('Spanish', 'casas');
	assert.deepEqual([originalWord, form_of], ['casas', ['casar']], 'the other word stays one click away');
});

test('by the counts in a list of levels', async () => {
	const count = async (word, n) => db.execute({ sql: 'INSERT INTO levels VALUES (?,?,?,?,?)', args: ['Spanish', word, 1, -n, 'levels-spanish'] });
	for (const [word, n] of Object.entries({ casa: 2028, casar: 215, habla: 20, hablar: 1200, 'ocasión': 90, ocasionar: 4, paso: 300, pasar: 1500, hija: 100, hijo: 500, miar: 900 })) await count(word, n);
	await leadsTo('Spanish', { casas: 'casa', hablas: 'hablar', ocasiones: 'ocasión', pasas: 'pasar', hijas: 'hija', casa: 'casa' });
	const { baseWords } = await load('/src/lib/server/entries.ts'), { mostUsed } = await load('/src/lib/languages/shared.ts');
	assert.equal((await baseWords('mías', 'Spanish', mostUsed('Spanish', () => 1)))[0], (await baseWords('mías', 'Spanish'))[0], 'small words are left alone');
	assert.equal((await baseWords('casas', 'Spanish', mostUsed('Spanish', () => 15, { casas: 'casar' })))[0], 'casar', 'an exception');
});

test('Chinese words typed in pinyin', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	await importPack('cc-cedict', [{ format: 'cedict', path: dictFile('cc.gz', [
		'朋友 朋友 [peng2 you5] /friend/', '女人 女人 [nu:3 ren2] /woman/', '學習 学习 [xue2 xi2] /to learn; to study/', '血洗 血洗 [xue4 xi3] /to massacre/', '我 我 [wo3] /I; me/', '愛 爱 [ai4] /to love/', '你 你 [ni3] /you/',
		'愛 爱 [ai4] /affection/', '門 门 [men2] /gate/', '人 人 [ren2] /person; people/', '水 水 [shui3] /water/'
	].join('\n')) }]);
	const found = async (word) => (await look('Chinese', word)).matches?.map((m) => m.word) ?? null;
	for (const typed of ['pengyou', 'péngyou', 'peng you', 'Peng2 you5', 'péng yǒu', 'pengyou3']) assert.deepEqual(await found(typed), ['朋友'], typed);
	for (const typed of ['nvren', 'nü ren', 'nu:3 ren2', 'nǚrén']) assert.deepEqual(await found(typed), ['女人'], typed);
	assert.deepEqual((await found('xuexi')).sort(), ['学习', '血洗']);
	assert.deepEqual([await found('xuéxí'), await found('xue4xi3')], [['学习'], ['血洗']], 'with tones, only those');
	assert.deepEqual([await found('wo ai ni'), await found('ai')], [['我', '爱', '你'], ['爱']], 'word by word, and each word once');
	assert.deepEqual([await found('water'), await found('xyz')], [['水'], null], 'English still works');
	assert.equal((await look('Chinese', '朋友')).reading, 'péng you');
});
