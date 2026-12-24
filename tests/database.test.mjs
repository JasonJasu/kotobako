import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { createClient } from '@libsql/client';
import { call, cleanup, dir, openDatabase } from './setup.mjs';

after(cleanup);

test('upgrades an old database after backing it up', async () => {
	const old = createClient({ url: `file:${process.env.DB_PATH}` });
	await old.batch([
		'CREATE TABLE decks (id TEXT PRIMARY KEY, name TEXT NOT NULL, language TEXT, created_at INTEGER)',
		`CREATE TABLE cards (id TEXT PRIMARY KEY, deck_id TEXT, word TEXT NOT NULL, language TEXT NOT NULL, meaning TEXT, reading TEXT,
			examples TEXT DEFAULT '[]', words TEXT DEFAULT '[]', translation TEXT, difficulty_hint TEXT, frequency_hint TEXT, word_class TEXT,
			interval INTEGER DEFAULT 1, ease_factor REAL DEFAULT 2.5, repetitions INTEGER DEFAULT 0, due_date INTEGER DEFAULT 0,
			last_quality INTEGER DEFAULT -1, is_discovery INTEGER DEFAULT 0, created_at INTEGER)`,
		"INSERT INTO decks VALUES ('d','Old','Japanese',1)",
		"INSERT INTO cards (id,deck_id,word,language) VALUES ('c','d','猫','Japanese')"
	], 'write');
	old.close();

	const db = await openDatabase();
	assert.equal((await db.execute('SELECT word FROM cards')).rows[0].word, '猫');
	assert.equal(readdirSync(join(dir, 'backups')).length, 1);
	await openDatabase();
	assert.equal(readdirSync(join(dir, 'backups')).length, 1, 'no backup when nothing changes');
});

test('keeps searches made before the history had days', async () => {
	const db = await openDatabase();
	await db.batch(['DROP TABLE activity', 'ALTER TABLE reviews DROP COLUMN mode', 'ALTER TABLE cards DROP COLUMN notes', 'DROP TABLE searches', `CREATE TABLE searches (language TEXT NOT NULL, word TEXT NOT NULL, reading TEXT NOT NULL, translation TEXT NOT NULL, entry_id INTEGER,
		times INTEGER NOT NULL, searched_at INTEGER NOT NULL, PRIMARY KEY (language, word, reading))`,
		"INSERT INTO searches VALUES ('Japanese','猫','ねこ','cat',6,2,100)", 'PRAGMA user_version=5'], 'write');
	await openDatabase();
	const { rows } = await db.execute('SELECT word, reading, searched_at FROM searches');
	assert.deepEqual({ ...rows[0] }, { word: '猫', reading: 'ねこ', searched_at: 100 });
});

test('card updates only accept known fields', async () => {
	const patch = (body) => call('cards/[id]', 'PATCH', { params: { id: 'c' }, body });
	assert.equal((await patch({ meaning: 'cat' })).status, 200);
	assert.equal((await patch({ "meaning='x' --": 1 })).status, 400);
	assert.equal((await patch({ id: 'z' })).status, 400);
});
