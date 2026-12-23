import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, load, openDatabase } from './setup.mjs';

let db, deck;
before(async () => {
	db = await openDatabase();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
});
after(cleanup);
const karai = { word: '辛い', reading: 'からい', translation: 'spicy', language: 'Japanese', entry_id: 26 };
const remember = (...words) => call('searches', 'POST', { body: { words } });
const list = async (language = 'Japanese', query = {}) => (await call('searches', 'GET', { query: { language, ...query } })).body.searches;

test('remembers searches by day', async () => {
	await remember(karai);
	await remember({ word: 'chat', language: 'French' });
	await remember(karai);
	assert.deepEqual((await list()).map((s) => [s.word, s.reading, s.days, s.has_card]), [['辛い', 'からい', 1, false]], 'once a day');
	await db.execute('UPDATE searches SET searched_at=searched_at-2*86400');
	await remember(karai);
	await remember({ ...karai, reading: 'つらい', entry_id: 27 });
	assert.deepEqual((await list()).map((s) => [s.reading, s.days]), [['つらい', 1], ['からい', 2], ['からい', 2]]);
	const { daysAgo } = await load('/src/lib/dates.ts');
	assert.equal((await list('Japanese', { since: daysAgo(0) })).length, 2, 'only today');
	assert.equal((await list('Japanese', { since: daysAgo(6) })).length, 3);
	assert.equal((await list('French')).length, 1);
});

test('shows which reading has a card', async () => {
	await db.execute({ sql: "INSERT INTO cards (id,deck_id,word,reading,language) VALUES ('c',?,'辛い','からい','Japanese')", args: [deck] });
	assert.deepEqual((await list()).map((s) => [s.reading, s.has_card]), [['つらい', false], ['からい', true], ['からい', true]]);
	assert.deepEqual((await list('Japanese', { unsaved: 1 })).map((s) => s.reading), ['つらい']);
});

test('refuses bad searches and loads a long history in parts', async () => {
	for (const words of [undefined, [], [null], [{ word: '', language: 'Japanese' }], [{ word: 'x' }], [{ ...karai, reading: 5 }]]) {
		assert.equal((await call('searches', 'POST', { body: { words } })).status, 400);
	}
	for (let n = 0; n < 6; n++) await remember(...Array.from({ length: 90 }, (_, i) => ({ word: `w${n}-${i}`, language: 'German' })));
	const { total, searches } = (await call('searches', 'GET', { query: { language: 'German', limit: 200 } })).body;
	assert.deepEqual([total, searches.length, searches[0].word], [540, 200, 'w5-89']);
});

test('searches are in backups, not deck files', async () => {
	const { restoreAll, exportAll } = await load('/src/lib/server/backup.ts');
	const backup = JSON.parse(JSON.stringify(await exportAll()));
	assert.ok(!JSON.stringify((await call('decks/file', 'GET', { query: { deck_id: deck } })).body).includes('つらい'));
	await call('searches', 'DELETE', { query: { id: (await list())[0].id } });
	assert.deepEqual((await list()).map((s) => s.reading), ['からい', 'からい']);
	const { daysAgo } = await load('/src/lib/dates.ts');
	await call('searches', 'DELETE', { query: { language: 'Japanese', since: daysAgo(0) } });
	assert.equal((await list()).length, 1, 'older searches stay');
	await call('searches', 'DELETE', { query: { language: 'Japanese' } });
	assert.equal((await list()).length, 0);
	assert.equal((await list('French')).length, 1, 'other languages stay');
	await restoreAll(backup);
	assert.equal((await list()).length, 3);
	delete backup.tables.searches;
	await restoreAll(backup); // made before searches were kept
	assert.equal((await list()).length, 0);
});

test('a card keeps its history', async () => {
	const history = () => call('cards/[id]/history', 'GET', { params: { id: 'c' } });
	assert.deepEqual((await history()).body.reviews, []);
	for (const quality of [1, 4]) await call('cards/[id]', 'POST', { params: { id: 'c' }, query: { action: 'review' }, body: { quality } });
	await call('cards/[id]', 'POST', { params: { id: 'c' }, query: { action: 'review' }, body: { quality: 5, practice: true } });
	const { body } = await history();
	assert.ok(body.added > 0);
	assert.deepEqual(body.reviews.map((r) => [r.quality, r.practice]), [[5, 1], [4, 0], [1, 0]]);
	assert.equal((await call('cards/[id]/history', 'GET', { params: { id: 'nope' } })).status, 404);
});

test('names days', async () => {
	const { dayName } = await load('/src/lib/dates.ts');
	const now = new Date(2026, 0, 2, 0, 30);
	const at = (...d) => new Date(...d).getTime() / 1000;
	assert.deepEqual([at(2026, 0, 2, 0, 1), at(2026, 0, 1, 23, 59), at(2025, 11, 30)].map((s) => dayName(s, now)), ['Today', 'Yesterday', 'Dec 30, 2025']);
});
