// Forms of verbs and adjectives, typed in kanji or hiragana, and words typed in kana
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const entry = (id, kanji, kana, pos, gloss, { common = true, misc = [] } = {}) => JSON.stringify({
	id: String(id), kanji: kanji.map((text) => ({ common, text, tags: [] })), kana: kana.map((text) => ({ common, text, tags: [], appliesToKanji: ['*'] })),
	sense: [{ partOfSpeech: [pos], misc, gloss: [{ text: gloss }], antonym: [], related: [], examples: [] }]
});
const uk = { misc: ['uk'] };
const words = [
	entry(1, ['為る'], ['する'], 'vs-i', 'to do', uk), entry(2, ['市内'], ['しない'], 'n', 'within the city'), entry(3, ['来る'], ['くる'], 'vk', 'to come'), entry(4, ['北'], ['きた'], 'n', 'north'),
	entry(5, ['居る'], ['いる'], 'v1', 'to be', uk), entry(6, ['以内'], ['いない'], 'n', 'within'), entry(7, ['行く'], ['いく'], 'v5k-s', 'to go'), entry(8, ['池'], ['いけ'], 'n', 'pond'), entry(9, ['移行'], ['いこう'], 'n', 'transition'),
	entry(10, ['買う'], ['かう'], 'v5u', 'to buy'), entry(11, ['刈る'], ['かる'], 'v5r', 'to cut', { common: false }), entry(12, ['待つ'], ['まつ'], 'v5t', 'to wait'), entry(13, ['消す'], ['けす'], 'v5s', 'to erase'), entry(14, ['土'], ['つち'], 'n', 'earth'),
	entry(15, ['槌'], ['つち'], 'n', 'hammer', { common: false }), entry(16, ['貰う'], ['もらう'], 'v5u', 'to receive', uk), entry(17, ['初めて'], ['はじめて'], 'adv', 'for the first time'), entry(18, ['始める'], ['はじめる'], 'v1', 'to begin'), entry(19, ['冷たい'], ['つめたい'], 'adj-i', 'cold'),
	entry(20, ['詰める'], ['つめる'], 'v1', 'to stuff'), entry(21, ['高い'], ['たかい'], 'adj-i', 'high'), entry(22, ['多角'], ['たかく'], 'n', 'many-sided', { common: false }), entry(23, ['良い', 'いい'], ['いい', 'よい'], 'adj-ix', 'good'), entry(24, ['要る'], ['いる'], 'v5r', 'to need', { ...uk, common: false }),
	entry(25, ['続ける'], ['つづける'], 'v1', 'to continue'), entry(26, ['続く'], ['つづく'], 'v5k', 'to go on'), entry(27, ['帰る'], ['かえる'], 'v5r', 'to go home'), entry(28, ['変える'], ['かえる'], 'v1', 'to change'), entry(29, ['食べる'], ['たべる'], 'v1', 'to eat'),
	entry(30, ['寄港'], ['きこう'], 'n', 'calling at a port'), entry(31, ['気候'], ['きこう'], 'n', 'climate'), entry(32, ['聞く'], ['きく'], 'v5k', 'to hear'),
	entry(33, ['機能'], ['きのう'], 'n', 'function'), entry(34, ['昨日'], ['きのう'], 'n', 'yesterday'), entry(35, ['蛙'], ['かえる'], 'n', 'frog', uk), entry(36, [], ['か'], 'prt', 'question'), entry(37, ['課'], ['か'], 'n', 'lesson'), entry(38, ['何時か'], ['いつか'], 'adv', 'someday', uk), entry(39, ['五日'], ['いつか'], 'n', 'fifth day')
];
const LEVELS = { 1: 5, 3: 5, 4: 5, 5: 5, 6: 4, 7: 5, 8: 5, 9: 1, 10: 5, 12: 5, 13: 5, 14: 3, 16: 4, 17: 5, 18: 4, 19: 5, 21: 5, 23: 5, 24: 5, 25: 3, 26: 4, 27: 5, 28: 3, 29: 5, 31: 3, 32: 5, 33: 3, 34: 5, 37: 3, 38: 3, 39: 5 };
before(async () => {
	await openDatabase();
	await (await load('/src/lib/server/dictionaries.ts')).importPack('jmdict', [{ format: 'jmdict', path: dictFile('jm.gz', `{\n"words": [\n${words.join(',\n')}]\n}`) }]);
	const db = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
	const ids = Object.fromEntries((await db.execute('SELECT id, word, senses FROM entries')).rows.map((r) => [JSON.parse(r.senses)[0], r.id]));
	for (const w of words.map((x) => JSON.parse(x))) if (LEVELS[w.id]) await db.execute({ sql: 'UPDATE entries SET jlpt=? WHERE id=?', args: [LEVELS[w.id], ids[w.sense[0].gloss[0].text]] });
});
after(cleanup);
const look = async (word, entry) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese', ...(entry && { entry: String(entry) }) } })).body;
async function means(expected) {
	const found = {};
	for (const word of Object.keys(expected)) found[word] = (await look(word)).translation ?? null;
	assert.deepEqual(found, expected);
}

test('basic forms in hiragana are forms, and other words stay words', async () => {
	await means({ しない: 'to do', しなかったら: 'to do', した: 'to do', しています: 'to do', きた: 'to come', いない: 'to be', いった: 'to go', いこう: 'to go', かった: 'to buy', たかく: 'high', かえない: 'to change', いらない: 'to need' });
	await means({ いけ: 'pond', はじめて: 'for the first time', つめたい: 'cold', もらう: 'to receive', いる: 'to be' });
	const kita = await look('きた');
	assert.deepEqual([kita.word, kita.originalWord], ['来る', 'きた']);
	assert.equal((await look('きた', kita.own_entry)).translation, 'north', 'one click away');
	assert.deepEqual((await look('はじめて')).form_of, ['始める']);
	assert.deepEqual((await look('いけ')).form_of, [], 'nobody means a command here');
	assert.deepEqual([(await look('きこう')).sound, (await look('きこう')).others.length], ['きこう', 1], 'one of the nouns, since 気候 is a common word');
});

test('"can" forms and commands lead to their verb', async () => {
	await means({ 買える: 'to buy', 買えなかった: 'to buy', 待てない: 'to wait', 消せ: 'to erase', 続けよう: 'to continue', 食べられなかった: 'to eat', よくなければ: 'good', 帰れる: 'to go home' });
});

test('a word typed in kana is shown in kanji, unless it is usually written in kana', async () => {
	const tsuchi = await look('つち');
	assert.deepEqual([tsuchi.word, tsuchi.sound, tsuchi.reading, tsuchi.others.map((o) => o.word)], ['土', 'つち', 'つち', ['槌']]);
	assert.equal((await look('つち', tsuchi.others[0].entry_id)).word, '槌');
	assert.deepEqual([(await look('もらう')).word, (await look('する')).word, (await look('土')).sound], ['もらう', 'する', undefined]);
	const [deck] = (await call('decks', 'GET')).body;
	await call('dictionary', 'POST', { body: { word: tsuchi.word, deck_id: deck.id, entry: tsuchi.entry_id } });
	assert.deepEqual((await call('cards', 'GET', { query: { deck_id: deck.id } })).body.map((c) => [c.word, c.reading]), [['土', 'つち']]);
	assert.equal((await look('つち')).in_deck, true);
});

test('of words that sound the same, the one learnt first comes first', async () => {
	await means({ きのう: 'yesterday', かえる: 'to go home', いつか: 'someday', 機能: 'function' });
	assert.deepEqual((await look('きのう')).others.map((o) => o.word), ['機能']);
	const { arrange } = await load('/src/lib/languages/japanese/server/order.ts');
	const e = (word, rank, jlpt, word_class = 'noun') => ({ word, reading: 'か', rank, jlpt, word_class, senses: '[]' });
	assert.deepEqual(arrange('か', [e('か', -0.9, null, 'other'), e('課', 5.7, 3), e('可', 5.8, 3), e('加', 6, null), e('彼', 26, 5)]).map((x) => x.word), ['か', '課', '可', '加', '彼'], 'the particle stays first, and rare spellings last');
	const { extractWords } = await load('/src/lib/server/article.ts');
	assert.ok((await extractWords('きのう帰った。', 'Japanese')).some((w) => w.translation === 'yesterday'), 'in articles too');
});

test('a list of words is taken as it is written', async () => {
	const { lookup } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual([(await lookup('きた', 'Japanese')).translation, (await lookup('つち', 'Japanese')).word], ['north', 'つち']);
	assert.equal((await look('kita')).matches.map((m) => m.translation).join(), 'to come,north', 'romaji can be either');
});
