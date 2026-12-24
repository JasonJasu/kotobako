import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { createClient } from '@libsql/client';
import { call, cleanup, dir, installChinese, load, openDatabase } from './setup.mjs';

after(cleanup);
const strokes = async (char, lang) => (await call('strokes', 'GET', { query: { char, lang } })).body;

test('strokes that were installed before Chinese had them stay, as Japanese ones', async () => {
	const old = createClient({ url: `file:${process.env.DICT_DB_PATH}` });
	await old.batch([
		'CREATE TABLE packs (id TEXT PRIMARY KEY, language TEXT NOT NULL, entries INTEGER NOT NULL, installed_at INTEGER DEFAULT (unixepoch()))',
		"INSERT INTO packs (id, language, entries) VALUES ('kanji-strokes', 'Japanese', 1)",
		'CREATE TABLE strokes (literal TEXT PRIMARY KEY, paths TEXT, pack TEXT)',
		`INSERT INTO strokes VALUES ('直', '["M1,1c1,1"]', 'kanji-strokes')`
	], 'write');
	old.close();
	await openDatabase();
	assert.deepEqual(await strokes('直', 'Japanese'), ['M1,1c1,1']);
	assert.match((await strokes('直', 'Chinese')).error, /install Stroke order under/);
	assert.match((await strokes('直', 'Korean')).error, /^No stroke order/);
});

test('Chinese characters have strokes of their own', async () => {
	const { importPack, removePack } = await load('/src/lib/server/dictionaries.ts');
	const path = join(dir, 'hans.txt');
	writeFileSync(path, [['直', ['M 0 900 Q 512 388 1024 -124 Z', 'M 512 388 C 0 0 0 0 0 0 Z'], [[[0, 900], [1024, -124]], [[512, 388], [0, 388]]]], ['一', ['M 0 900 Z'], [[[0, 900], [512, 900]]]]]
		.map(([character, strokes, medians]) => JSON.stringify({ character, strokes, medians })).join('\n') + '\n');
	assert.equal(await importPack('chinese-strokes', [{ format: 'brush', path }]), 2);
	// From a square of 1024 whose y goes up, to one of 109 whose y goes down
	assert.deepEqual((await strokes('直', 'Chinese'))[0], { shape: 'M 0,0 Q 54.5,54.5 109,109 Z', line: 'M0,0L109,109' });
	assert.deepEqual(await strokes('直', 'Japanese'), ['M1,1c1,1']);
	const { rules } = await load('/src/lib/languages/server.ts');
	await installChinese();
	const count = async (char) => (await rules('Chinese').characters.info(char))[0].strokes;
	assert.deepEqual([await count('一'), await count('我')], [1, undefined], 'the number of strokes, where the drawing is known');
	await removePack('chinese-strokes');
	assert.match((await strokes('直', 'Chinese')).error, /install Stroke order under/);
	assert.deepEqual(await strokes('直', 'Japanese'), ['M1,1c1,1']);
});

test('traditional characters are drawn as in Taiwan, and simplified ones as in China', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const file = (name, ...drawings) => {
		writeFileSync(join(dir, name), drawings.map(([character, n]) => JSON.stringify({ character, strokes: Array(n).fill('M 0 900 Z'), medians: Array(n).fill([[0, 900], [512, 900]]) })).join('\n'));
		return join(dir, name);
	};
	const n = await importPack('chinese-strokes', [
		{ format: 'brush-traditional', path: file('hant.txt', ['過', 13], ['骨', 10]) },
		{ format: 'brush', path: file('hans.txt', ['過', 11], ['骨', 9], ['过', 6]) },
		{ format: 'brush', path: file('more.txt', ['过', 7], ['聖', 13]) }
	]);
	assert.equal(n, 4, 'each character counts once');
	const counts = [];
	for (const c of '過骨过聖') counts.push((await strokes(c, 'Chinese')).length);
	assert.deepEqual(counts, [13, 9, 6, 13]);
});
