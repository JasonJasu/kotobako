import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installChinese, installJapanese, load, openDatabase } from './setup.mjs';

let db, deck, lookup, article;
before(async () => {
	db = await openDatabase();
	await installJapanese();
	await installChinese();
	lookup = await load('/src/lib/server/lookup.ts');
	article = await load('/src/lib/server/article.ts');
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
});
after(cleanup);
const search = async (word, lang = 'Japanese') => (await call('dictionary', 'GET', { query: { word, lang } })).body;

test('converts romaji', async () => {
	const { romajiToKana } = await load('/src/lib/languages/japanese/romaji.ts');
	const pairs = { neko: 'ねこ', konnichiwa: 'こんにちわ', "kin'en": 'きんえん', gakkou: 'がっこう', matcha: 'まっちゃ', tsuduku: 'つづく', syashin: 'しゃしん', 'ra-men': 'らーめん', 'tōkyō': 'とうきょう', hon: 'ほん', zasshi: 'ざっし', ryokou: 'りょこう', jisho: 'じしょ' };
	for (const [r, k] of Object.entries(pairs)) assert.equal(romajiToKana(r), k);
	for (const bad of ['library', 'cat', '', 'x']) assert.equal(romajiToKana(bad), null);
});

test('finds words typed in romaji, inflected or not', async () => {
	assert.equal((await search('neko')).matches[0].word, '猫');
	assert.equal((await search('tabeta')).matches[0].word, '食べる');
	assert.equal((await search('ki wo tsukeru')).matches[0].word, '気をつける');
	assert.equal((await search('library')).matches[0].word, '図書館', 'English still works');
});

test('links JLPT levels', async () => {
	assert.equal((await search('猫')).level, 'N5');
	assert.equal((await search('不審者')).difficulty_hint, 'beginner');
	assert.equal((await search('図書館')).level, null);
});

test('articles keep set phrases together', async () => {
	const words = (await article.extractWords('夜は気をつけてください。猫が気を食べる。', 'Japanese')).map((w) => w.word);
	assert.ok(words.includes('気をつける'), words.join());
	assert.ok(words.includes('気') && words.includes('食べる'), 'and split other words: ' + words.join());
});

test('splits Chinese into dictionary words', async () => {
	assert.deepEqual((await article.extractWords('我的中文很好。', 'Chinese')).map((w) => w.word), ['我', '中文', '很', '好']);
	assert.equal((await search('王', 'Chinese')).translation, 'king', 'names come last');
	assert.equal((await search('學習', 'Chinese')).reading, 'xué xí');
});

test('Discover skips words marked as known', async () => {
	await call('import', 'POST', { body: { words: '不審者', deck_id: deck } });
	const { body } = await call('discovery', 'POST', { body: { deck_id: deck } });
	assert.equal(body.word, '不審');
	await call('cards', 'DELETE', { query: { id: body.id } });
	await call('known', 'POST', { body: { words: ['不審'], deck_id: deck, known: true } });
	assert.equal((await call('discovery', 'POST', { body: { deck_id: deck } })).status, 404);
});
