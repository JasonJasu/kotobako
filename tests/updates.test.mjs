import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { after, before, test } from 'node:test';
import { cleanup, load, openDatabase } from './setup.mjs';

const DAY = 86400_000;
const line = (i) => `字${i} 字${i} [zi4] /word ${i}/`;
const text = (n) => Array.from({ length: n }, (_, i) => line(i)).join('\n') + '\n';
const real = globalThis.fetch;
let site, downloads, d, u, settings, db;
const pack = async (now) => (await d.listPacks(now && now / 1000)).find((p) => p.id === 'cc-cedict');

before(async () => {
	await openDatabase();
	d = await load('/src/lib/server/dictionaries.ts');
	u = await load('/src/lib/server/dictionary-updates.ts');
	settings = await load('/src/lib/server/settings.ts');
	db = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
	site = { version: 'Mon', entries: 10 };
	downloads = 0;
	globalThis.fetch = async (_url, init) => {
		if (site.down) throw new Error('No internet');
		if (init?.method !== 'HEAD') downloads++;
		return new Response(init?.method === 'HEAD' ? null : gzipSync(text(site.entries)), { headers: { 'last-modified': site.version } });
	};
	await d.installPack('cc-cedict', () => {});
});
after(async () => { globalThis.fetch = real; await cleanup(); });
const month = () => Date.now() + 31 * DAY;

test('a dictionary is called old after three months, unless it never changes', async () => {
	assert.equal((await pack()).old, false);
	assert.equal((await pack(Date.now() + 91 * DAY)).old, true);
	assert.equal((await d.listPacks()).find((p) => p.id === 'pitch-accent').changes, false);
	assert.ok((await d.listPacks()).filter((p) => p.id.endsWith('-sentences')).every((p) => !p.changes), 'a dated release never changes');
	assert.equal((await d.listPacks()).find((p) => p.id === 'jmdict').changes, true);
});

test('nothing is updated while the setting is off, or before a month has passed', async () => {
	assert.equal(await u.autoUpdate(month()), null);
	assert.equal(await settings.saveSettings({ auto_update: true }), null);
	assert.equal(await u.autoUpdate(), null);
	assert.equal(downloads, 1);
});

test('the same version is not downloaded again, and counts as checked', async () => {
	await db.execute('UPDATE packs SET installed_at=1, checked_at=1');
	assert.equal(await u.autoUpdate(), 'cc-cedict');
	assert.equal(downloads, 1);
	assert.equal((await pack()).old, false);
});

test('a new version is installed', async () => {
	site = { version: 'Tue', entries: 12 };
	assert.equal(await u.autoUpdate(month()), 'cc-cedict');
	assert.deepEqual([downloads, (await pack()).entries], [2, 12]);
});

test('a broken new version is refused, and tried again a day later', async () => {
	site = { version: 'Wed', entries: 3 };
	const now = Date.now() + 40 * DAY;
	await u.autoUpdate(now);
	assert.equal((await pack()).entries, 12, 'the old one stays');
	assert.match(u.updateErrors.get('cc-cedict'), /missing many entries/);
	assert.equal(await u.autoUpdate(now + DAY / 2), null);
	site = { down: true };
	await u.autoUpdate(now + 2 * DAY);
	assert.equal((await pack()).entries, 12);
	site = { version: 'Thu', entries: 13 };
	await u.autoUpdate(now + 4 * DAY);
	assert.deepEqual([(await pack()).entries, u.updateErrors.size], [13, 0]);
});

test('a very large dictionary is only updated by itself when that is allowed', async () => {
	await db.execute("INSERT INTO packs (id, language, entries, installed_at) VALUES ('wiktionary-english', 'English', 5, 1)");
	const before = downloads;
	assert.equal(await u.autoUpdate(), null);
	assert.equal(downloads, before);
	assert.equal((await d.listPacks()).find((p) => p.id === 'wiktionary-english').old, true, 'but the reminder mentions it');
	await settings.saveSettings({ auto_update_large: true });
	site = { down: true };
	assert.equal(await u.autoUpdate(), 'wiktionary-english');
	await db.execute({ sql: 'UPDATE packs SET installed_at=?', args: [Math.floor(Date.now() / 1000)] });
	await db.execute({ sql: "DELETE FROM packs WHERE id='cc-cedict'" });
	assert.equal(await u.autoUpdate(Date.now() + 40 * DAY), null, 'every three months, not every month');
	assert.equal(await u.autoUpdate(Date.now() + 86 * DAY), 'wiktionary-english');
});
