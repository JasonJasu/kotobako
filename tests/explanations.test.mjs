import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, installJapanese, installNames, load, openDatabase } from './setup.mjs';

let dictionaries;
const look = async (word, entry) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese', ...(entry && { entry }) } })).body;
const reading = async (word, r) => { const d = await look(word); return d.reading === r ? d : look(word, d.others.find((o) => o.reading === r).entry_id); };
const texts = (d) => d.explanations.map((e) => e.tokens.map((t) => t.t).join(''));

const page = (word, pos, glosses, more = {}) => ({ word, lang_code: 'ja', pos, senses: glosses.map((g) => (typeof g === 'string' ? { glosses: [g] } : g)), ...more });
const spelled = (...forms) => ({ forms: forms.map((form) => ({ form, tags: ['kanji'] })) });
const read = (...forms) => ({ forms: forms.map((form) => ({ form, tags: ['transliteration'] })) });
const pages = [
	page('辛い', 'character', ['からいの漢字表記。', 'つらいの漢字表記。']),
	page('からい', 'adj', [{ glosses: ['舌を刺激するような味。'], examples: [{ text: 'カレーが辛くておいしい。', bold_text_offsets: [[4, 7]] }] }]),
	page('つらい', 'adj', ['苦しい。'], spelled('辛（い）')), page('つらい', 'adj', ['まだらい。'], spelled('斑い')),
	page('猫', 'noun', ['（ねこ）動物の一つ。', '（ビョウ）別の読み。', '（ねこ ／ 古:ねこま）人になつく。'], read('ビョウ', 'ねこ')),
	page('上手', 'noun', ['うまいこと。', 'うわてを参照。']), page('うわて', 'noun', [{ glosses: ['川の上流の方。'], tags: ['dated'] }], spelled('上手')),
	page('図書館', 'noun', [{ glosses: ['（としょかん）本のある所。', 'その建物。^([要出典])'] }]),
	page('行く', 'character', ['いくの漢字表記。']), page('いく', 'verb', [{ glosses: ['目的地へ移動する。'], examples: [{ text: '学校へ行く。' }] }]),
	page('いたい', 'adj', ['板のようだ。'], spelled('板い')), page('ちゅうしょく', 'verb', ['名詞ではない。']),
	{ ...page('猫', 'noun', ['中国語の説明。']), lang_code: 'zh' },
];
before(async () => { await openDatabase(); dictionaries = await installJapanese(); });
after(cleanup);

test('nothing is shown without the dictionary', async () => {
	assert.deepEqual((await look('猫')).explanations, []);
	const path = dictFile('ja.gz', pages.map((p) => JSON.stringify(p)).join('\n'));
	assert.equal(await dictionaries.importPack('japanese-explanations', [{ format: 'jawiktionary', path }]), 10, 'entries with a meaning of their own');
});

test('explanations follow the reading', async () => {
	assert.deepEqual(texts(await reading('辛い', 'からい')), ['舌を刺激するような味。']);
	assert.deepEqual(texts(await reading('辛い', 'つらい')), ['苦しい。'], 'not the word that only sounds the same');
	assert.deepEqual(texts(await look('猫')), ['動物の一つ。', '人になつく。']);
	assert.deepEqual(texts(await reading('上手', 'じょうず')), ['うまいこと。']);
	const upper = await reading('上手', 'うわて');
	assert.deepEqual([texts(upper), upper.explanations[0].label], [['川の上流の方。'], '古風']);
	assert.deepEqual(texts(await look('図書館')), ['その建物。'], 'without notes about sources');
	assert.deepEqual(texts(await look('行きました')), ['目的地へ移動する。']);
});

test('nothing is shown when it may be about another word', async () => {
	assert.deepEqual(texts(await look('痛い')), []);
	assert.deepEqual(texts(await look('昼食')), []);
	assert.deepEqual(texts(await look('食べる')), []);
});

test('words in an explanation have furigana and can be looked up', async () => {
	const [first] = (await look('行く')).explanations;
	assert.deepEqual(first.tokens.filter((t) => t.click).map((t) => t.t), ['目的', '地', '移動', 'する']);
	assert.deepEqual(first.tokens.find((t) => t.t === '移動').ruby, [['移動', 'いどう']]);
});

test('cards show the explanation of the word they were made from', async () => {
	const { id: deck_id } = (await call('decks', 'POST', { body: { name: 'Cards', language: 'Japanese' } })).body;
	const spicy = await reading('辛い', 'からい'), painful = await reading('辛い', 'つらい');
	for (const entry of [spicy.entry_id, painful.entry_id]) await call('dictionary', 'POST', { body: { word: '辛い', deck_id, entry } });
	await call('dictionary', 'POST', { body: { word: '猫', deck_id, edits: { translation: 'kucing' } } });
	await installNames();
	await call('dictionary', 'POST', { body: { word: '上手', deck_id } });
	const db = (await load('/src/lib/server/db.ts')).getDB();
	const cards = async () => new Map((await call('cards', 'GET', { query: { deck_id, queue: 'due' } })).body.map((c) => [c.reading, texts(c)]));
	const shown = await cards();
	assert.deepEqual([shown.get('からい'), shown.get('つらい')], [['舌を刺激するような味。'], ['苦しい。']]);
	assert.deepEqual(shown.get('ねこ'), ['動物の一つ。', '人になつく。'], 'also when the meaning was reworded');
	await db.execute("UPDATE cards SET translation='Neko (female name)' WHERE word='猫'");
	assert.deepEqual((await cards()).get('ねこ'), [], 'a name is not the animal');
	await db.execute("UPDATE cards SET word_class='grammar' WHERE word='猫'");
	assert.deepEqual((await cards()).get('ねこ'), []);
});

test('removing it takes the explanations away and nothing else', async () => {
	await dictionaries.removePack('japanese-explanations');
	const d = await look('猫');
	assert.deepEqual([d.explanations, d.translation], [[], 'cat (esp. the domestic (tame) cat)']);
	const { saveSettings, getSettings } = await load('/src/lib/server/settings.ts');
	assert.equal((await getSettings()).explanations, true);
	assert.equal(await saveSettings({ explanations: 'no' }), 'Invalid value for explanations');
});
