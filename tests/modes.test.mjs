import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installChinese, installJapanese, load, openDatabase } from './setup.mjs';

let db, deck;
before(async () => {
	db = await openDatabase();
	await installJapanese();
	await installChinese();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
});
after(cleanup);

test('accepts answers in kanji, kana or romaji', async () => {
	const { isCorrect } = await load('/src/lib/answer.ts');
	for (const input of ['食べる', 'たべる', 'タベル', 'taberu', ' Taberu ']) assert.ok(isCorrect(input, ['食べる', 'たべる'], 'Japanese'), input);
	for (const input of ['', 'たべた', 'eat', ' ']) assert.equal(isCorrect(input, ['食べる', 'たべる'], 'Japanese'), false, input);
	assert.ok(isCorrect('ookii', ['おおきい'], 'Japanese') && isCorrect('ko-hi-', ['コーヒー'], 'Japanese'));
	assert.ok(isCorrect('École', ['école'], 'French') && isCorrect('ecole', ['école'], 'French') && !isCorrect('ècole', ['école'], 'French'));
});

test('blanks the word as it is used in the sentence', async () => {
	const { makeCloze } = await load('/src/lib/server/cloze.ts');
	const ja = (word, reading, ...examples) => makeCloze({ word, reading, language: 'Japanese', examples });
	assert.deepEqual(await ja('食べる', 'たべる', '昼食を食べました。\nI ate lunch.'),
		{ before: '昼食を', after: '。', en: 'I ate lunch.', answers: ['食べました', 'たべました', '食べる', 'たべる'] });
	assert.equal((await ja('図書館', 'としょかん', '図書館に行く。')).after, 'に行く。');
	assert.equal((await ja('気をつける', 'きをつける', '車に気をつけて！')).answers[0], '気をつけて');
	assert.equal(await ja('猫', 'ねこ', '犬がいる。'), null);
	assert.equal((await makeCloze({ word: '好', reading: 'hǎo', language: 'Chinese', examples: ['中文很好。'] })).before, '中文很');
});

test('makes a JLPT starter deck', async () => {
	assert.deepEqual((await call('starter', 'GET')).body, [{ level: 5, words: 3, name: 'JLPT N5', label: 'N5 · 3 words' }]);
	const { body } = await call('starter', 'POST', { body: { level: 5 } });
	const { id, added } = JSON.parse(body.trim().split('\n\n').at(-1).slice(6));
	assert.equal(added, 3);
	assert.deepEqual((await call('cards', 'GET', { query: { deck_id: id } })).body.map((c) => c.word).sort(), ['不審者', '猫', '食べる'].sort());
	assert.equal((await call('starter', 'POST', { body: { level: 5 } })).status, 409, 'only once');
	assert.equal((await call('starter', 'POST', { body: { level: 1 } })).status, 404);
});

test('kanji pages list meanings and words', async () => {
	const owner = (await db.execute("SELECT deck_id FROM cards WHERE word='食べる' LIMIT 1")).rows[0].deck_id;
	const { body } = await call('kanji', 'GET', { query: { char: '食', deck_id: owner } });
	assert.equal(body.meanings, 'eat');
	assert.equal(body.strokes, 9);
	assert.deepEqual(body.words.map((w) => [w.word, w.in_deck]), [['食べる', true], ['昼食', false]]);
	const other = (await call('kanji', 'GET', { query: { char: '食', deck_id: 'other' } })).body;
	assert.ok(other.words.every((w) => !w.in_deck), 'only counts the chosen deck');
	assert.equal((await call('kanji', 'GET', { query: { char: 'x' } })).status, 404);
});

test('progress adds up', async () => {
	await call('import', 'POST', { body: { words: '猫 食べる', deck_id: deck } });
	const cards = (await call('cards', 'GET', { query: { deck_id: deck } })).body;
	const review = (id, quality) => call('cards/[id]', 'POST', { params: { id }, query: { action: 'review' }, body: { quality } });
	for (const q of [1, 1, 4]) await review(cards[0].id, q);
	await review(cards[1].id, 4);
	await db.execute({ sql: "INSERT INTO reviews (id, card_id, deck_id, reviewed_at, quality, first, practice, before) VALUES ('y', ?, ?, unixepoch()-86400, 4, 0, 0, '{}')", args: [cards[0].id, deck] });
	const { body } = await call('progress', 'GET', { query: { deck_id: deck } });
	assert.equal(body.streak, 2);
	assert.equal(body.accuracy, 67, 'first looks at new cards do not count');
	assert.deepEqual([body.history.length, body.history.at(-1).total, body.history.at(-2).total], [30, 4, 1]);
	assert.equal(body.upcoming[1].total, 2);
	assert.deepEqual(body.hardest.map((w) => [w.word, w.misses]), [[cards[0].word, 2]]);
	assert.ok((await call('progress', 'GET')).body.total > body.total, 'all decks');
});
