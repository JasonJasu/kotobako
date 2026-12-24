// Example sentences from a .zip, for a language whose dictionary has none
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { call, cleanup, dictFile, dir, load, openDatabase } from './setup.mjs';

// A small .zip with one stored and one compressed file
function zip(files) {
	const parts = [], list = [];
	let at = 0;
	for (const [name, text, packed] of files) {
		const data = packed ? deflateRawSync(Buffer.from(text)) : Buffer.from(text), head = Buffer.alloc(30), entry = Buffer.alloc(46);
		head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(packed ? 8 : 0, 8); head.writeUInt32LE(data.length, 18); head.writeUInt16LE(name.length, 26);
		entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(packed ? 8 : 0, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(at, 42);
		parts.push(head, Buffer.from(name), data);
		list.push(entry, Buffer.from(name));
		at += 30 + name.length + data.length;
	}
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(at, 16);
	return Buffer.concat([...parts, ...list, end]);
}
const look = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'Chinese' } })).body;
let d, source;
before(async () => {
	await openDatabase();
	d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('cc-cedict', [{ format: 'cedict', path: dictFile('cc.gz', ['朋友 朋友 [peng2 you5] /friend/', '學 学 [xue2] /to learn/', '學生 学生 [xue2 sheng5] /student/', '我 我 [wo3] /I; me/', '是 是 [shi4] /to be/', '有 有 [you3] /to have/'].join('\n')) }]);
	source = d.PACKS.find((p) => p.id === 'chinese-sentences').sources[0];
});
after(cleanup);

test('sentences come from both files of the zip, and are used where the word is one', async () => {
	assert.deepEqual((await look('朋友')).examples, [], 'nothing without the add-on');
	const path = join(dir, 'pairs.zip'), zh = ['我有朋友。', '我是学生。', '我学我学。', '我有朋友。', 'OK?', '好', ''], en = ['I have friends.', 'I am a student.', 'I learn.', "I've got friends.", 'OK?', 'Good', ''];
	writeFileSync(path, zip([['README', 'x', false], [source.zip[1], en.join('\n'), true], [source.zip[0], zh.join('\n'), false]]));
	assert.equal(await d.importPack('chinese-sentences', [{ ...source, path }]), 3, 'each sentence once, and none without Chinese in it');
	assert.deepEqual((await look('朋友')).examples, ['我有朋友。\nI have friends.']);
	assert.deepEqual((await look('学')).examples, ['我学我学。\nI learn.'], 'not the one with 学生');
	const { makeCloze } = await load('/src/lib/server/cloze.ts');
	assert.equal((await makeCloze({ word: '朋友', reading: 'péng you', language: 'Chinese', examples: (await look('朋友')).examples })).before, '我有');
	writeFileSync(path, 'not a zip');
	await assert.rejects(d.importPack('chinese-sentences', [{ ...source, path }]), /zip/);
	assert.equal((await look('朋友')).examples.length, 1, 'a broken download changes nothing');
	await d.removePack('chinese-sentences');
	assert.deepEqual((await look('朋友')).examples, []);
});
