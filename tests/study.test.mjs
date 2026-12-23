import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, load, openDatabase } from './setup.mjs';

let db, srs;
const deck = 'd';
const add = (id, values = {}) => {
	const row = { id, deck_id: deck, word: id, language: 'Japanese', ...values };
	return db.execute({ sql: `INSERT INTO cards (${Object.keys(row)}) VALUES (${Object.keys(row).map(() => '?')})`, args: Object.values(row) });
};
const queue = async (kind = 'due') => (await call('cards', 'GET', { query: { deck_id: deck, queue: kind } })).body.map((c) => c.id);
const review = (id, quality, practice) => call('cards/[id]', 'POST', { params: { id }, query: { action: 'review' }, body: { quality, practice } });
const card = async (id) => (await db.execute({ sql: 'SELECT * FROM cards WHERE id=?', args: [id] })).rows[0];
const stats = async () => (await call('stats', 'GET', { query: { deck_id: deck } })).body;
const reset = async () => {
	await db.batch(['DELETE FROM cards', 'DELETE FROM reviews', 'DELETE FROM settings'], 'write');
};

before(async () => {
	db = await openDatabase();
	srs = await load('/src/lib/srs.ts');
	await db.execute("INSERT INTO decks (id,name,language) VALUES ('d','Test','Japanese')");
});
after(cleanup);

test('intervals grow, and easier grades never come back sooner', () => {
	for (const repetitions of [0, 1, 2, 5]) {
		const c = { interval: 6, ease_factor: 1.3, repetitions, learning: 0 };
		const [hard, good, easy] = [3, 4, 5].map((q) => srs.schedule(c, q).interval);
		assert.ok(hard <= good && good <= easy, `${repetitions}: ${hard} ${good} ${easy}`);
		if (repetitions > 1) assert.ok(hard > c.interval);
	}
	assert.equal(srs.intervalLabel({ interval: 1, ease_factor: 2.5, repetitions: 0, learning: 0 }, 1), '10m');
});

test('repeated misses in one session lower the ease only once', () => {
	let c = { interval: 20, ease_factor: 2.5, repetitions: 4, learning: 0 };
	for (let i = 0; i < 4; i++) c = srs.schedule(c, 1);
	assert.equal(c.ease_factor, 2.3);
});

test('a missed card returns in the same session, after the others', async () => {
	await reset();
	await add('a'); await add('b');
	await review('a', 1);
	assert.deepEqual(await queue(), ['b']);
	await review('b', 4);
	assert.deepEqual(await queue(), ['a']);
	await review('a', 4);
	assert.deepEqual(await queue(), []);
	assert.equal((await card('a')).learning, 0);
});

test('new cards stop at the daily limit, and more can be allowed', async () => {
	await reset();
	for (let i = 0; i < 5; i++) await add('n' + i, { created_at: i });
	await call('settings', 'PATCH', { body: { new_per_day: 2 } });
	assert.deepEqual(await queue(), ['n0', 'n1']);
	await review('n0', 4);
	assert.deepEqual(await queue(), ['n1']);
	assert.deepEqual([(await stats()).due, (await stats()).newWaiting, (await stats()).reviewedToday], [1, 3, 1]);
	await call('more-new', 'POST', { body: { deck_id: deck, count: 2 } });
	assert.deepEqual(await queue(), ['n1', 'n2', 'n3']);
});

test('undo restores the exact schedule and the daily count', async () => {
	await reset();
	await add('u', { repetitions: 3, interval: 15, ease_factor: 2.4, last_quality: 4, due_date: 100 });
	const old = await card('u');
	await review('u', 1);
	assert.notDeepEqual(await card('u'), old);
	const { body } = await call('undo', 'POST', { body: { deck_id: deck } });
	assert.equal(body.card.id, 'u');
	assert.deepEqual(await card('u'), old);
	assert.equal((await stats()).reviewedToday, 0);
	assert.equal((await call('undo', 'POST', { body: { deck_id: deck } })).status, 404);
});

test('the daily goal counts each card once, in every deck', async () => {
	await reset();
	const done = async () => (await stats()).goalDone;
	await add('g1');
	await add('g2');
	await db.execute("INSERT INTO decks (id,name,language) VALUES ('second','Second','Japanese')");
	await db.execute("INSERT INTO cards (id,deck_id,word,language) VALUES ('g3','second','g3','Japanese')");
	const start = await done();
	await review('g1', 1);
	await review('g1', 4);
	await review('g3', 4);
	assert.equal(await done(), start + 2);
	assert.equal((await stats()).reviewedToday, 1, 'this deck only');
	await review('g2', 4);
	await call('undo', 'POST', { body: { deck_id: deck } });
	assert.equal(await done(), start + 2);
	await db.execute("UPDATE decks SET deleted_at=1 WHERE id='second'");
	assert.equal(await done(), start + 1, 'not decks in the trash');
});

test('extra practice leaves the schedule alone', async () => {
	await reset();
	await add('p', { repetitions: 3, interval: 15, last_quality: 4, due_date: 9999999999 });
	assert.deepEqual(await queue(), []);
	assert.deepEqual(await queue('practice'), ['p']);
	const old = await card('p');
	await review('p', 1, true);
	assert.deepEqual(await card('p'), old);
});

test('rejects bad grades and settings', async () => {
	assert.equal((await review('p', 2)).status, 400);
	assert.equal((await call('settings', 'PATCH', { body: { new_per_day: -1 } })).status, 400);
	assert.equal((await call('settings', 'PATCH', { body: { daily_goal: 2.5 } })).status, 400);
	assert.equal((await call('settings', 'PATCH', { body: { password: 'x' } })).status, 400);
	assert.equal((await call('settings', 'PATCH', { body: { theme: 'pink' } })).status, 400);
	assert.equal((await call('settings', 'PATCH', { body: { theme: 'system', one_card: true } })).status, 200);
});

test('brings the cards on a board up to date', async () => {
	await reset();
	const id = '猫';
	await add(id);
	await call('cards/[id]', 'PATCH', { params: { id }, body: { meaning: 'edited' } });
	const { body } = await call('cards', 'GET', { query: { ids: `${id},gone`, mode: 'flip' } });
	assert.deepEqual(body.map((c) => [c.id, c.meaning]), [[id, 'edited']]);
	assert.ok(Array.isArray(body[0].examples));
});
