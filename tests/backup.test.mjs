import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { after, before, test } from 'node:test';
import { call, cleanup, dir, load, openDatabase } from './setup.mjs';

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
	assert.equal((await call('backup/auto', 'POST', { body: { name: '../kotobako.db' } })).status, 400);
	const { status, body } = await call('backup/auto', 'POST', { body: { name: first } });
	assert.deepEqual([status, body.decks], [200, 1]);
	assert.deepEqual(await names(), ['My Words']);
	assert.ok(m.listBackups().some((b) => b.reason === 'before-restore'), 'the replaced data is kept');
});

test('daily copies do not push out the ones made before an upgrade', async () => {
	await m.backupDatabase('before-update');
	for (let i = 0; i < 22; i++) await m.backupDatabase('daily');
	const daily = () => m.listBackups().filter((b) => b.reason === 'daily').length;
	// The copy that was restored stays open until this process ends. Windows can hold on to others for a moment, which then go the next time
	for (let i = 0; i < 10 && daily() > 21; i++) {
		await new Promise((done) => setTimeout(done, 300));
		await m.backupDatabase('daily');
	}
	assert.ok(daily() <= 21, `${daily()} copies`);
	assert.ok(m.listBackups().some((b) => b.reason === 'before-update'));
});

test('keeps up-to-date copies in a second folder', async () => {
	const s = await load('/src/lib/server/second-backup.ts');
	const { restoreAll } = await load('/src/lib/server/backup.ts');
	const folder = join(dir, 'other drive');
	const files = () => readdirSync(folder).sort();
	const day = (n) => new Date(Date.now() + n * 86400_000);

	for (const bad of ['relative', m.BACKUP_DIR, join(dir, 'missing', 'deeper'), join(dir, 'kotobako.db')]) await assert.rejects(s.chooseSecondFolder(bad), bad);
	assert.equal(s.secondBackup().folder, null, 'a bad folder is not kept');

	await db.execute(`INSERT INTO settings VALUES ('password', '"secret"')`);
	await s.chooseSecondFolder(`"${folder}"`);
	assert.equal(files().length, 1);
	const text = readFileSync(join(folder, files()[0]), 'utf8');
	assert.ok(!text.includes('secret'), 'the password stays here');

	writeFileSync(join(folder, 'my notes.json'), 'mine');
	await s.saveSecondBackup(day(1));
	assert.equal(files().length, 2, 'nothing changed, so no new copy');
	for (let i = 2; i < 25; i++) {
		await db.execute(`UPDATE decks SET name='Day ${i}'`);
		assert.ok(await s.saveSecondBackup(day(i)));
	}
	assert.equal(files().filter((f) => f.startsWith('kotobako-auto-')).length, 20);
	assert.ok(files().includes('my notes.json'), 'other files are left alone');
	assert.ok(!files().some((f) => f.endsWith('.part')));

	await restoreAll(JSON.parse(text));
	assert.deepEqual(await names(), ['My Words']);
	assert.equal(s.secondBackup().folder, folder, 'restoring keeps the chosen folder');

	// The drive is unplugged, then comes back
	renameSync(folder, `${folder} away`);
	assert.equal(await s.saveSecondBackup(), false);
	assert.match(s.secondBackup().error, /connected/);
	assert.ok(!existsSync(folder), 'and the folder is not made again somewhere else');
	assert.equal(s.secondBackup(+day(40)).late, true);
	renameSync(`${folder} away`, folder);
	assert.ok(await s.saveSecondBackup());
	assert.deepEqual([s.secondBackup().error, s.secondBackup().late], ['', false]);

	assert.equal((await call('backup/folder', 'POST', { body: { folder: dir } })).status, 403, 'only from this computer');
	await s.chooseSecondFolder(null);
	assert.equal(s.secondBackup().folder, null);
	assert.ok(files().length > 20, 'the copies are kept');
});

test('remembers when a backup was downloaded, on this computer only', async () => {
	assert.equal((await call('backup/folder', 'GET')).body.downloaded, null);
	const { body } = await call('backup', 'GET');
	const { downloaded } = (await call('backup/folder', 'GET')).body;
	assert.ok(Date.now() - downloaded < 60_000);
	assert.ok(!(await call('backup', 'GET')).body.tables.settings.some((s) => s.key === 'backup_downloaded'), 'not in the file');
	await call('backup', 'POST', { body });
	assert.ok((await call('backup/folder', 'GET')).body.downloaded, 'restoring keeps it');
});

test('many rows are added at once exactly as they were', async () => {
	const m = await load('/src/lib/server/db.ts');
	const db = m.getDB();
	await db.execute('CREATE TABLE bulk (t TEXT, n INTEGER, r REAL, d TEXT DEFAULT \'none\')');
	const odd = ['', '12', '1.0', 'null', '"quoted" \\ \' line\nbreak', '猫 🐈', '{"a":[1]}'];
	const rows = [...odd.map((t, i) => ({ t, n: i, r: i + 0.5 })), { t: null, n: null, r: 2 }, { t: 'full', n: -1, r: 0.1, d: null }, ...Array.from({ length: 2500 }, (_, i) => ({ t: `w${i}`, n: i, r: i }))];
	const statements = m.insertAll('bulk', rows);
	assert.ok(statements.length <= 5);
	await db.batch(statements, 'write');
	const back = (await db.execute('SELECT *, typeof(t) kind FROM bulk ORDER BY rowid')).rows;
	assert.deepEqual(back.map(({ t, n, r, d }) => ({ t, n, r, d })), rows.map((r) => ({ d: 'none', ...r })).map(({ t, n, r, d }) => ({ t, n, r, d })));
	assert.equal(back[1].kind, 'text', 'text that looks like a number stays text');
	await db.execute('DROP TABLE bulk');
});
