// Kotobako was called Kotoba until December 2026. What it saved under that name must keep working.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { call, cleanup, dir, load, openDatabase } from './setup.mjs';

const at = (...names) => join(dir, ...names);
// Runs in a Kotobako of its own, because Windows keeps a file open for a while after it is closed
function elsewhere(path, sql) {
	const code = "const { cleanup, openDatabase } = await import('./tests/setup.mjs'); await (await openDatabase()).execute(process.argv[1]); await cleanup();";
	const run = spawnSync(process.execPath, ['--input-type=module', '-e', code, sql], { env: { ...process.env, TEST_DB_PATH: path }, encoding: 'utf8' });
	assert.equal(run.status, 0, run.stderr);
}
let db, m;
before(async () => {
	m = await load('/src/lib/server/db.ts');
	elsewhere(at('kotoba.db'), "INSERT INTO decks (id, name, language) VALUES ('old', 'From before', 'Japanese')");
	db = await openDatabase();
});
after(cleanup);

test('kotoba.db gets the new name, with everything in it', async () => {
	assert.deepEqual([existsSync(at('kotoba.db')), existsSync(at('kotobako.db'))], [false, true]);
	assert.ok((await call('decks', 'GET')).body.some((d) => d.name === 'From before'));
});

test('backups and deck files made as Kotoba can be opened', async () => {
	const backup = (await call('backup', 'GET')).body;
	assert.equal(backup.app, 'kotobako');
	assert.equal((await call('backup', 'POST', { body: { ...backup, app: 'kotoba' } })).status, 200);
	const deck = (await call('decks/file', 'GET', { query: { deck_id: 'old' } })).body;
	assert.equal(deck.app, 'kotobako-deck');
	assert.equal((await call('decks/file', 'POST', { body: { file: { ...deck, app: 'kotoba-deck' }, progress: true } })).status, 200);
	for (const app of ['kotoba', 'kotobako']) assert.match((await call('decks/file', 'POST', { body: { file: { ...backup, app } } })).body.error, /backup of everything/);
	for (const app of ['kotoba-deck', 'kotobako-deck']) assert.match((await call('backup', 'POST', { body: { ...deck, app } })).body.error, /holds one deck/);
	assert.equal((await call('backup', 'POST', { body: { ...backup, app: 'other' } })).status, 400);
});

test('older copies are listed, and make room for new ones', async () => {
	mkdirSync(m.BACKUP_DIR, { recursive: true });
	writeFileSync(join(m.BACKUP_DIR, 'kotoba-2026-12-22-17-51-54-9921-daily.db'), '');
	assert.equal(m.listBackups().at(-1).name, 'kotoba-2026-12-22-17-51-54-9921-daily.db');

	const s = await load('/src/lib/server/second-backup.ts'), folder = at('other drive');
	mkdirSync(folder);
	for (let i = 1; i <= 20; i++) writeFileSync(join(folder, `kotoba-auto-2026-11-${String(i).padStart(2, '0')}.json`), '{}');
	await s.chooseSecondFolder(folder);
	const files = readdirSync(folder).sort();
	assert.deepEqual([files.length, files[0], files.filter((f) => f.startsWith('kotobako-auto-')).length], [20, 'kotoba-auto-2026-11-02.json', 1]);
	await s.chooseSecondFolder(null);
});

test('the password setting works under both names', async () => {
	const auth = await load('/src/lib/server/auth.ts');
	assert.equal(await auth.hasPassword(), false);
	for (const name of ['KOTOBA_PASSWORD', 'KOTOBAKO_PASSWORD']) {
		process.env[name] = 'test';
		assert.equal(await auth.hasPassword(), true, name);
		delete process.env[name];
	}
});

test('kotoba.db keeps its name while it was not closed properly', () => {
	mkdirSync(at('unclosed'));
	elsewhere(at('unclosed', 'kotoba.db'), "INSERT INTO decks (id, name, language) VALUES ('old', 'From before', 'Japanese')");
	writeFileSync(at('unclosed', 'kotoba.db-wal'), '');
	elsewhere(at('unclosed', 'kotobako.db'), "UPDATE decks SET name = 'Found' WHERE id = 'old'");
	assert.deepEqual([existsSync(at('unclosed', 'kotoba.db')), existsSync(at('unclosed', 'kotobako.db'))], [true, false]);
	rmSync(at('unclosed', 'kotoba.db-wal'), { force: true });
	elsewhere(at('unclosed', 'kotobako.db'), 'SELECT 1');
	assert.deepEqual([existsSync(at('unclosed', 'kotoba.db')), existsSync(at('unclosed', 'kotobako.db'))], [false, true], 'and is renamed the next time');
});
