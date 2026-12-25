// Example sentences from a .zip, for a language whose dictionary has none
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { call, cleanup, dictFile, dir, installJapanese, load, openDatabase } from './setup.mjs';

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

test('languages with spaces between words find sentences by every form of a word', async () => {
	const word = (word, pos, gloss, forms = [], example) => JSON.stringify({ word, pos, senses: [{ glosses: [gloss], ...(example && { examples: [{ text: example, english: 'Own.' }] }) }], forms: forms.map((form) => ({ form, tags: ['x'] })) });
	const pack = (language) => d.PACKS.find((p) => p.id === `${language}-sentences`).sources[0];
	const add = async (language, pairs) => {
		const path = join(dir, `${language}.zip`), s = pack(language);
		writeFileSync(path, zip([[s.zip[0], pairs.map((p) => p[0]).join('\n'), true], [s.zip[1], pairs.map((p) => p[1]).join('\n'), true]]));
		return d.importPack(`${language}-sentences`, [{ ...s, path }]);
	};
	const { lookup } = await load('/src/lib/server/lookup.ts'), { makeCloze } = await load('/src/lib/server/cloze.ts');
	const examples = async (word, language) => (await lookup(word, language)).examples.map((e) => e.split('\n')[0]);
	const LONG = 'Das Buch, das er mir vor vielen Jahren an einem kalten Abend im Winter geschenkt hatte, lag noch dort.';
	await d.importPack('wiktionary-german', [{ format: 'wiktionary', path: dictFile('de.gz', [word('gehen', 'verb', 'to go', ['geht', 'ging', 'haben']), word('Haus', 'noun', 'house', ['Häuser']), word('essen', 'verb', 'to eat', ['isst']), word('Essen', 'noun', 'food'),
		word('haben', 'verb', 'to have'), word('Hund', 'noun', 'dog', [], 'Der Hund bellt.'), word('Brot', 'noun', 'bread', [], 'frisches Brot'), word('Ei', 'noun', 'egg', [], 'ein Ei'), word('Buch', 'noun', 'book', [], LONG), word('Tag', 'noun', 'day')].join('\n')) }]);
	assert.deepEqual(await examples('gehen', 'German'), [], 'nothing without the add-on');
	const many = Array.from({ length: 20 }, (_, i) => [`Heute ist Tag ${'abcdefghijklmnopqrst'[i]}.`, 'Today is a day.']);
	assert.equal(await add('german', [['Er geht heute nach Hause.', 'He goes home today.'], ['Die Häuser sind alt.', 'The houses are old.'], ['Wir essen heute.', 'We eat today.'], ['Das Essen ist gut.', 'The food is good.'], ['Wir haben einen Hund.', 'We have a dog.'], ['Das Brot ist alt.', 'The bread is old.'], ['Das Buch ist gut.', 'The book is good.'], ['Ja.', 'Yes.'], ['Er geht heute nach Hause.', 'He is going home.'], ...many]), 27, 'each sentence once, and not single words');
	assert.deepEqual(await examples('gehen', 'German'), ['Er geht heute nach Hause.'], 'and not the one with haben');
	assert.deepEqual([await examples('Haus', 'German'), await examples('Essen', 'German'), await examples('essen', 'German')], [['Die Häuser sind alt.'], ['Das Essen ist gut.'], ['Wir essen heute.']]);
	assert.deepEqual(await examples('Hund', 'German'), ['Der Hund bellt.', 'Wir haben einen Hund.'], 'an example of its own comes first');
	assert.deepEqual([await examples('Brot', 'German'), await examples('Ei', 'German')], [['Das Brot ist alt.', 'frisches Brot'], ['ein Ei']], 'and pieces of a sentence last');
	assert.deepEqual(await examples('Buch', 'German'), ['Das Buch ist gut.', LONG], 'an easy one before a long quote');
	assert.equal((await examples('Tag', 'German')).length, 2);
	const cloze = await makeCloze({ word: 'gehen', reading: null, language: 'German', examples: ['Er geht heute nach Hause.\nHe goes home today.'] });
	assert.deepEqual([cloze.before, cloze.answers[0]], ['Er ', 'geht']);
	await d.importPack('wiktionary-french', [{ format: 'wiktionary', path: dictFile('fr.gz', [word('ami', 'noun', 'friend', ['amis'])].join('\n')) }]);
	await add('french', [["Voici l'ami de Tom.", "Here is Tom's friend."]]);
	assert.deepEqual(await examples('ami', 'French'), ["Voici l'ami de Tom."]);
	await d.importPack('wiktionary-korean', [{ format: 'wiktionary', path: dictFile('ko.gz', [word('학교', 'noun', 'school')].join('\n')) }]);
	await add('korean', [['나는 학교에 가요.', 'I go to school.']]);
	assert.deepEqual(await examples('학교', 'Korean'), ['나는 학교에 가요.'], 'endings follow the word');
	await d.removePack('german-sentences');
	assert.deepEqual([await examples('gehen', 'German'), await examples('ami', 'French')], [[], ["Voici l'ami de Tom."]], 'only its own sentences are removed');
});

test('a pattern such as "X me la come" is no example to start with', async () => {
	const d = await load('/src/lib/server/dictionaries.ts');
	const senses = [{ glosses: ['to eat'], examples: [['X me la come', 'I do not care about X'], ['Me gusta comer pan.', 'I like to eat bread.'], ['Tengo ganas de comer.', 'I feel like eating.']].map(([text, english]) => ({ text, english, translation: english })) }];
	await d.importPack('wiktionary-spanish', [{ format: 'wiktionary', path: dictFile('es-x.gz', JSON.stringify({ word: 'comer', pos: 'verb', senses })) }]);
	const { examples } = await (await load('/src/lib/server/lookup.ts')).lookup('comer', 'Spanish');
	assert.deepEqual(examples.map((e) => e.split('\n')[0]), ['Me gusta comer pan.', 'Tengo ganas de comer.']);
});

test('only the easiest sentences are kept for each word', async () => {
	const { easiest } = await load('/src/lib/server/sentences.ts'), short = 'der hund schläft heute sehr gut', pairs = new Map([['der hund schläft heute sehr gut und morgen auch wieder ganz lange', '-'], [short, '-']]);
	for (let i = 0; i < 12; i++) pairs.set(`${short} ${'abcdefghijkl'[i]}`, '-');
	const kept = await Array.fromAsync(easiest(pairs, 'German'));
	assert.equal(kept[0].text, short);
	assert.equal(kept.filter((s) => s.words.includes('hund')).length, 8);
});

test('Japanese finds sentences by dictionary form, and English needs no translation', async () => {
	const { lookup } = await load('/src/lib/server/lookup.ts'), examples = async (word, language) => (await lookup(word, language)).examples;
	const add = async (language, files) => { const path = join(dir, `${language}2.zip`), [s] = d.PACKS.find((p) => p.id === `${language}-sentences`).sources; writeFileSync(path, zip(s.zip.map((name, i) => [name, files[i].join('\n'), true]))); return d.importPack(`${language}-sentences`, [{ ...s, path }]); };
	await installJapanese();
	assert.deepEqual(await examples('行く', 'Japanese'), []);
	assert.equal(await add('japanese', [['彼は毎朝公園へ行きます。', '私は毎晩パンを食べています。', 'はい。'], ['He goes to the park every morning.', 'I eat bread every night.', 'Yes.']]), 2);
	assert.deepEqual(await examples('行く', 'Japanese'), ['彼は毎朝公園へ行きます。\nHe goes to the park every morning.']);
	assert.deepEqual((await examples('食べる', 'Japanese')).map((x) => x.split('\n')[0]), ['昼食を食べた。', '私は毎晩パンを食べています。'], 'its own comes first');
	await d.importPack('wiktionary-english', [{ format: 'wiktionary', path: dictFile('en2.gz', [{ word: 'notebook', pos: 'noun', senses: [{ glosses: ['a book to write in'] }], forms: [{ form: 'notebooks', tags: ['plural'] }] }].map((e) => JSON.stringify(e)).join('\n')) }]);
	await add('english', [['She bought two notebooks.', 'Hello.']]);
	assert.deepEqual(await examples('notebook', 'English'), ['She bought two notebooks.']);
});
