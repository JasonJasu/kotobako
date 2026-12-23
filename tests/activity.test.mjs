import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, load, openDatabase } from './setup.mjs';

let db;
before(async () => {
	db = await openDatabase();
	const deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	await db.execute({ sql: "INSERT INTO cards (id,deck_id,word,language) VALUES ('c',?,'猫','Japanese')", args: [deck] });
});
after(cleanup);
const send = (...events) => call('activity', 'POST', { body: { events } });
const totals = async () => (await call('activity', 'GET')).body;
const review = (mode) => call('cards/[id]', 'POST', { params: { id: 'c' }, query: { action: 'review' }, body: { quality: 4, mode } });
const modes = async () => (await db.execute('SELECT mode FROM reviews ORDER BY rowid')).rows.map((r) => r.mode);

test('adds up what was done each day', async () => {
	assert.equal((await totals()).since, null);
	await send({ kind: 'time', detail: 'study', seconds: 60 }, { kind: 'listen', detail: '猫', language: 'Japanese' });
	await send({ kind: 'time', detail: 'study', seconds: 30 }, { kind: 'listen', detail: '猫', language: 'Japanese' }, { kind: 'missed', detail: 'zzz', language: 'Japanese' });
	const { since, ...rest } = await totals();
	assert.equal(since, new Date().toLocaleDateString('sv'));
	assert.deepEqual(rest, { seconds: 90, listened: 2, kanji: 0, missed: 1 });
	assert.equal((await db.execute('SELECT * FROM activity')).rows.length, 3, 'one row for each thing in a day');
});

test('refuses anything else', async () => {
	for (const e of [null, {}, { kind: 'other', detail: 'x' }, { kind: 'listen', detail: '' }, { kind: 'listen', detail: 'x'.repeat(201) }, { kind: 'time', detail: 'study' },
		{ kind: 'time', detail: 'study', seconds: 9999 }, { kind: 'time', detail: 'elsewhere', seconds: 5 }]) assert.equal((await send(e)).status, 400, JSON.stringify(e));
	assert.equal((await call('activity', 'POST', { body: {} })).status, 400);
});

test('answers keep their study mode', async () => {
	await review('listen');
	await review('made up');
	assert.deepEqual(await modes(), ['listen', null]);
});

test('is backed up, can be turned off, and can be deleted', async () => {
	const { exportAll, restoreAll } = await load('/src/lib/server/backup.ts');
	const backup = JSON.parse(JSON.stringify(await exportAll()));
	await call('settings', 'PATCH', { body: { record_activity: false } });
	await send({ kind: 'kanji', detail: '猫' });
	await review('type');
	assert.equal((await totals()).kanji, 0);
	assert.deepEqual(await modes(), ['listen', null, null]);

	await call('activity', 'DELETE');
	assert.equal((await totals()).since, null);
	assert.deepEqual(await modes(), [null, null, null], 'the answers themselves stay');
	await restoreAll(backup);
	assert.equal((await totals()).seconds, 90);
	assert.deepEqual(await modes(), ['listen', null]);
});
