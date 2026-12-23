import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, openDatabase } from './setup.mjs';

let db, deck;
const now = Math.floor(Date.now() / 1000);
const day = (ago) => new Date((now - ago * 86400) * 1000).toLocaleDateString('sv');
const time = (ago, seconds, page = 'study') => db.execute({ sql: "INSERT INTO activity VALUES (?,'time',?,'',1,?)", args: [day(ago), page, seconds] });
const review = (card, quality, ago, { first = 0, mode = 'flip', repetitions = 0, practice = 0 } = {}) => db.execute({
	sql: 'INSERT INTO reviews (id,card_id,deck_id,reviewed_at,quality,first,practice,before,mode) VALUES (?,?,?,?,?,?,?,?,?)',
	args: [crypto.randomUUID(), card, deck, now - ago * 86400, quality, first, practice, JSON.stringify({ repetitions }), mode]
});
const stats = async () => (await call('stats', 'GET', { query: { deck_id: deck } })).body;
const week = async () => (await call('progress', 'GET', { query: { deck_id: deck } })).body.week;

before(async () => {
	db = await openDatabase();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	for (let i = 0; i < 30; i++) await db.execute({ sql: "INSERT INTO cards (id,deck_id,word,language) VALUES (?,?,?,'Japanese')", args: [`c${i}`, deck, `w${i}`] });
});
after(cleanup);

test('estimates the time from your own pace', async () => {
	assert.deepEqual([(await stats()).due, (await stats()).minutes], [15, null], 'nothing to go on yet');
	await time(2, 300);
	await time(2, 5000, 'dictionary'); // not studying
	await time(3, 9999); // no answers that day
	for (let i = 0; i < 19; i++) await review(`c${i}`, 4, 2);
	for (let i = 0; i < 9; i++) await review(`c${i}`, 4, 2, { mode: null }); // from before time was recorded
	assert.equal((await stats()).minutes, null, 'still too few');
	await review('c19', 1, 2);
	await review('c19', 4, 2); // a repeat takes time, but isn't another card
	assert.equal((await stats()).minutes, 4, '15 cards at 15 seconds');
	await db.execute('DELETE FROM reviews');
	await db.execute('DELETE FROM activity');
});

test('compares the last 7 days with the 7 before', async () => {
	await review('c1', 4, 0, { first: 1 });
	await review('c1', 4, 6, { repetitions: 2 });
	await review('c2', 1, 1, { repetitions: 2 });
	await review('c3', 4, 1, { repetitions: 2, practice: 1 });
	await review('c4', 4, 7, { repetitions: 2 });
	await review('c4', 4, 13);
	await review('c4', 4, 14);
	await time(0, 60);
	await time(8, 600);
	let w = await week();
	assert.deepEqual(w.now, { reviews: 4, learned: 1, seconds: 60, accuracy: 67 });
	assert.deepEqual(w.before, { reviews: 2, learned: 1, seconds: null, accuracy: 100 }, 'time was not recorded for that whole week');
	await time(20, 30);
	w = await week();
	assert.equal(w.before.seconds, 600);
});
