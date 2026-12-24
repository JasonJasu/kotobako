import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installJapanese, load, openDatabase } from './setup.mjs';

let db, deck, file;
const cardsOf = async (id) => (await call('cards', 'GET', { query: { deck_id: id } })).body;
const open = (body) => call('decks/file', 'POST', { body });
const count = async (table) => Number((await db.execute(`SELECT COUNT(*) n FROM ${table}`)).rows[0].n);
before(async () => {
	db = await openDatabase();
	await installJapanese();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	await call('import', 'POST', { body: { words: '食べる 猫 図書館', deck_id: deck } });
	const cards = await cardsOf(deck);
	await call('cards/[id]', 'PATCH', { params: { id: cards[0].id }, body: { meaning: 'my own words', notes: 'my note' } });
	for (const quality of [1, 4]) await call('cards/[id]', 'POST', { params: { id: cards[0].id }, query: { action: 'review' }, body: { quality } });
	await call('decks', 'POST', { body: { name: 'Another deck' } });
	file = (await call('decks/file', 'GET', { query: { deck_id: deck } })).body;
});
after(cleanup);

// Everything about a card except which deck it is in
const plain = (cards) => cards.map(({ id, deck_id, ...c }) => c).sort((a, b) => (a.word < b.word ? -1 : 1));

test('a deck file brings back the cards, schedule and history', async () => {
	assert.ok(!JSON.stringify(file).includes('Another deck'), 'only this deck is in the file');
	const before = await cardsOf(deck);
	const { status, body } = await open({ file, progress: true });
	assert.equal(status, 200);
	assert.deepEqual([body.name, body.cards], ['My Words (2)', 3]);
	assert.deepEqual(plain(await cardsOf(body.id)), plain(before));
	assert.deepEqual(await cardsOf(deck), before, 'the original is untouched');
	const history = (id) => db.execute({ sql: 'SELECT reviewed_at, quality, first, practice, before FROM reviews WHERE deck_id=? ORDER BY rowid', args: [id] }).then((r) => r.rows.map((x) => ({ ...x, before: JSON.parse(x.before) })));
	assert.equal((await history(body.id)).length, 2);
	assert.deepEqual(await history(body.id), await history(deck));
	const again = (await call('decks/file', 'GET', { query: { deck_id: body.id } })).body;
	assert.deepEqual(again.cards, file.cards, 'saving it again gives the same file');
	assert.equal((await call('undo', 'POST', { body: { deck_id: body.id } })).status, 200, 'the history still works');
});

test('reviews that came with a deck file count once for all decks together', async () => {
	const { progress, studyDay } = await load('/src/lib/server/progress.ts');
	const { studyStats, reviewCard } = await load('/src/lib/server/study.ts');
	const reviewed = async (id) => (await progress(id)).history.at(-1).total;
	const today = (await progress(null)).history.at(-1).day;
	const [all, goal, words] = [await reviewed(null), (await studyStats(deck)).goalDone, (await studyDay(today, null)).words.length];
	const { body } = await open({ file, progress: true });
	assert.equal(await reviewed(body.id), 2, 'the copy has its own history');
	assert.deepEqual([await reviewed(null), (await studyStats(deck)).goalDone, (await studyDay(today, null)).words.length], [all, goal, words]);
	await reviewCard((await cardsOf(body.id))[1].id, 4, false);
	assert.equal(await reviewed(null), all + 1, 'new answers in the copy count');
	// Without the original, the copy's reviews count
	await db.execute({ sql: 'UPDATE decks SET deleted_at=1 WHERE id<>?', args: [body.id] });
	assert.equal(await reviewed(null), 3);
	await db.execute('UPDATE decks SET deleted_at=NULL');
	await call('decks', 'DELETE', { query: { id: body.id } });
});

test('a shared deck can start fresh', async () => {
	const { body } = await open({ file, progress: false });
	const cards = await cardsOf(body.id);
	assert.ok(cards.every((c) => c.last_quality === -1 && c.repetitions === 0 && !c.learning));
	assert.ok(cards.some((c) => c.meaning === 'my own words'));
	assert.equal(cards.find((c) => c.meaning === 'my own words').notes, 'my note');
	assert.equal((await db.execute({ sql: 'SELECT 1 FROM reviews WHERE deck_id=?', args: [body.id] })).rows.length, 0);
});

test('damaged and wrong files add nothing', async () => {
	const [decks, cards] = [await count('decks'), await count('cards')];
	const broken = (change) => { const f = structuredClone(file); change(f); return f; };
	for (const bad of [null, {}, [], broken((f) => { f.format = 99; }), broken((f) => { f.language = 'Klingon'; }), broken((f) => { f.name = ' '; }),
		broken((f) => { f.cards[2].word = ''; }), broken((f) => { f.cards[2].examples = 'x'; }), broken((f) => { f.cards[2].due_date = 'soon'; }), broken((f) => { f.cards[2].meaning = {}; }),
		broken((f) => { f.cards.find((c) => c.reviews.length).reviews[0].before = null; })]) {
		assert.equal((await open({ file: bad })).status, 400, JSON.stringify(bad)?.slice(0, 80));
	}
	const { body: backup } = await call('backup', 'GET');
	assert.match((await open({ file: backup })).body.error, /Restore a backup/);
	assert.match((await call('backup', 'POST', { body: file })).body.error, /Open deck file/);
	assert.deepEqual([await count('decks'), await count('cards')], [decks, cards]);
	assert.equal((await call('decks/file', 'GET', { query: { deck_id: 'nope' } })).status, 404);
});
