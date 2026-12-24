import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const look = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'Indonesian' } })).body;
let deck;
before(async () => {
	await openDatabase();
	const entry = (word, pos, glosses, extra = {}) => ({ word, pos, senses: glosses.map((g) => ({ glosses: [g] })), ...extra });
	const rows = [entry('buku', 'noun', ['book']), entry('kirim', 'verb', ['to send']), entry('mengirim', 'verb', ['active of kirim']), entry('baca', 'verb', ['to read']), entry('membaca', 'verb', ['active of baca']),
		entry('tulis', 'verb', ['to write']), entry('sapu', 'noun', ['broom']), entry('lari', 'verb', ['to run']), entry('berlari', 'verb', ['to be running']), entry('cat', 'noun', ['paint']), entry('kucing', 'noun', ['cat (domestic)']),
		entry('bisa', 'noun', ['venom']), entry('bisa', 'verb', ['can, be able']), entry('gua', 'noun', ['cave']), entry('gua', 'pron', ['I; me']), entry('gue', 'pron', ['alternative spelling of gua']),
		entry('sedang', 'adj', ['medium']), entry('sedang', 'adv', ['Progressive aspect.']), entry('rumah', 'noun', ['abode'], { senses: [{ glosses: ['abode'], examples: [{ text: 'Rumah itu besar.', english: 'x' }] }] }), entry('griya', 'noun', ['house']), entry('to', 'noun', ['a thing']), entry('obrol', 'verb', ['to chat']), entry('besar', 'adj', ['big']), entry('ajar', 'verb', ['to teach']),
		{ word: 'dibaca', pos: 'verb', senses: [{ glosses: ['passive of baca'], form_of: [{ word: 'baca' }] }] },
		{ word: 'siswi', pos: 'noun', senses: [{ glosses: ['female equivalent of siswa'], form_of: [{ word: 'siswa' }] }] }, entry('siswa', 'noun', ['student'])];
	const d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('wiktionary-indonesian', [{ format: 'wiktionary', path: dictFile('id.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
	deck = (await call('decks', 'POST', { body: { name: 'Bahasa', language: 'Indonesian' } })).body.id;
});
after(cleanup);

test('finds words behind prefixes, endings and doubling', async () => {
	const expected = { bukunya: 'buku', 'buku-buku': 'buku', buku2: 'buku', bukumu: 'buku', mengirimkan: 'mengirim', dikirimkan: 'kirim', menuliskannya: 'tulis', menyapu: 'sapu', 'berlari-lari': 'berlari',
		dibaca: 'baca', dibacanya: 'baca', membacakan: 'membaca', pengajar: 'ajar', terbesar: 'besar', serumah: 'rumah', Bukunya: 'buku', mengecat: 'cat', ngobrol: 'obrol', nulis: 'tulis' };
	const found = {};
	for (const word of Object.keys(expected)) found[word] = (await look(word)).word;
	assert.deepEqual(found, expected);
	assert.equal((await look('xyzzy')).code, 'not_found');
});

test('meanings that point at another word say what it means', async () => {
	assert.equal((await look('membaca')).meaning, 'active of baca: to read');
	assert.equal((await look('gue')).meaning, 'alternative spelling of gua: I; me');
	assert.equal((await look('siswi')).meaning, 'female equivalent of siswa: student');
	assert.equal((await look('bisa')).meaning, 'can, be able', 'the everyday word first');
	const sedang = await look('sedang');
	assert.deepEqual([sedang.translation, sedang.others.map((o) => o.translation)], ['in the middle of doing something; currently', ['medium']]);
});

test('English works in the same box', async () => {
	assert.equal((await look('house')).matches[0].word, 'rumah');
	assert.equal((await look('to read')).matches[0].word, 'baca', 'not the Indonesian word to');
	const cat = await look('cat');
	assert.deepEqual([cat.meaning, cat.english.map((m) => m.word)], ['paint', ['kucing']]);
});

test('word lists and articles find the words too', async () => {
	const { body } = await call('import', 'POST', { body: { words: 'bukunya, membaca', deck_id: deck } });
	assert.deepEqual(body.trim().split('\n\n').map((e) => JSON.parse(e.slice(6)).word), ['buku', 'membaca', undefined]);
	const found = (await call('article', 'POST', { body: { text: 'Kucing itu di rumahnya.', deck_id: deck } })).body;
	assert.deepEqual(found.words.map((w) => w.word), ['kucing', 'rumah']);
});
