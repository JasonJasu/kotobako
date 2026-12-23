import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installJapanese, load, openDatabase } from './setup.mjs';

let db, deck;
const now = Math.floor(Date.now() / 1000);
const DAY = 86400;
const search = (word, reading, daysAgo, entry = null) => db.execute({ sql: "INSERT INTO searches (language,word,reading,translation,entry_id,searched_at) VALUES ('Japanese',?,?,?,?,?)", args: [word, reading, 'x', entry, now - daysAgo * DAY] });
const suggested = async () => (await call('searches/worth-saving', 'GET', { query: { language: 'Japanese' } })).body.map((w) => [w.word, w.reading, w.days]);
const day = (at) => new Date(at * 1000).toLocaleDateString('sv');
const review = (id, quality, at, first = 0, deckId = deck) => db.execute({ sql: "INSERT INTO reviews (id,card_id,deck_id,reviewed_at,quality,first,practice,before) VALUES (?,?,?,?,?,?,0,'{}')", args: [crypto.randomUUID(), id, deckId, at, quality, first] });

before(async () => {
	db = await openDatabase();
	await installJapanese();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
});
after(cleanup);

test('suggests words looked up on several days', async () => {
	for (const [w, r, ds] of [['猫', 'ねこ', [0, 1, 5]], ['辛い', 'つらい', [0, 2]], ['辛い', 'からい', [1, 2]], ['図書館', 'としょかん', [0]]]) for (const d of ds) await search(w, r, d);
	assert.deepEqual(await suggested(), [['猫', 'ねこ', 3], ['辛い', 'つらい', 2], ['辛い', 'からい', 2]]);
	await db.execute({ sql: "INSERT INTO cards (id,deck_id,word,reading,translation,language) VALUES ('k',?,'辛い','からい','spicy','Japanese')", args: [deck] });
	assert.deepEqual((await suggested()).map((w) => w[1]), ['ねこ', 'つらい'], 'only the reading without a card');
	await call('dictionary', 'POST', { body: { word: '猫', deck_id: deck } });
	assert.deepEqual((await suggested()).map((w) => w[1]), ['つらい']);
	await call('known', 'POST', { body: { words: ['辛い'], deck_id: deck, known: true } });
	assert.deepEqual(await suggested(), []);
	await call('known', 'POST', { body: { words: ['辛い'], deck_id: deck, known: false } });
	assert.equal((await suggested()).length, 1);
	assert.deepEqual((await call('searches/worth-saving', 'GET', { query: { language: 'French' } })).body, []);
});

test('the calendar and its days agree', async () => {
	const at = now - 3 * DAY;
	await db.execute("INSERT INTO decks (id,name,language) VALUES ('other','Other','French')");
	await db.execute("INSERT INTO cards (id,deck_id,word,language) VALUES ('f','other','chat','French')");
	const cat = (await db.execute("SELECT id FROM cards WHERE word='猫'")).rows[0].id;
	await review(cat, 4, at, 1);
	await review('k', 1, at);
	await review('k', 4, at);
	await review('f', 4, at, 0, 'other');
	await review(cat, 4, now - 500 * DAY);
	await db.execute({ sql: "INSERT INTO activity VALUES (?,'time','study','',1,120)", args: [day(at)] });

	const { calendar } = (await call('progress', 'GET', { query: { deck_id: deck } })).body;
	assert.deepEqual(calendar, [{ day: day(at), total: 3, correct: 2 }], 'one year only');
	const get = async (query) => (await call('progress/day', 'GET', { query: { day: day(at), ...query } })).body;
	const one = await get({ deck_id: deck });
	assert.deepEqual(one.words.map((w) => [w.word, w.answers, w.misses, w.first]), [['辛い', 2, 1, 0], ['猫', 1, 0, 1]]);
	assert.equal(one.seconds, 120);
	assert.equal((await get({})).words.length, 3, 'all decks');

	await call('cards', 'DELETE', { query: { id: 'k' } });
	assert.equal((await get({ deck_id: deck })).words[0].reading, 'からい', 'a deleted card still counts');
	assert.deepEqual((await get({ day: day(now - 5 * DAY) })).searches.map((s) => s.word), ['猫']);
	assert.equal((await call('progress/day', 'GET', { query: { day: 'yesterday' } })).status, 400);
});
