import assert from 'node:assert/strict';
import { basename } from 'node:path';
import { after, before, test } from 'node:test';
import { call, cleanup, load, openDatabase } from './setup.mjs';

let db, m;
before(async () => {
	db = await openDatabase();
	m = await load('/src/lib/server/db.ts');
});
after(cleanup);

const names = () => db.execute('SELECT name FROM decks ORDER BY name').then((r) => r.rows.map((d) => d.name));

test('saves one copy a day, only when something changed, and can go back to it', async () => {
	const tomorrow = (n) => new Date(Date.now() + n * 86400_000);
	const first = basename(await m.dailyBackup());
	assert.equal(await m.dailyBackup(), null, 'once a day');
	assert.equal(await m.dailyBackup(tomorrow(1)), null, 'nothing changed');
	assert.equal(m.listBackups().length, 1);
	await db.execute("INSERT INTO decks (id, name, language) VALUES ('x', 'Later', 'Japanese')");
	assert.ok(await m.dailyBackup(tomorrow(2)));

	const copies = (await call('backup/auto', 'GET')).body;
	assert.deepEqual(copies.map((c) => c.reason), ['daily', 'daily']);
	assert.ok(copies.some((c) => c.name === first));
	assert.equal((await call('backup/auto', 'POST', { body: { name: '../kotoba.db' } })).status, 400);
	const { status, body } = await call('backup/auto', 'POST', { body: { name: first } });
	assert.deepEqual([status, body.decks], [200, 1]);
	assert.deepEqual(await names(), ['My Words']);
	assert.ok(m.listBackups().some((b) => b.reason === 'before-restore'), 'the replaced data is kept');
});

test('daily copies do not push out the ones made before an upgrade', async () => {
	await m.backupDatabase('before-update');
	for (let i = 0; i < 22; i++) await m.backupDatabase('daily');
	const reasons = m.listBackups().map((b) => b.reason);
	// Windows can hold on to the copy that was just restored, which then goes the next time
	assert.ok(reasons.filter((r) => r === 'daily').length <= 21);
	assert.ok(reasons.includes('before-update'));
});
