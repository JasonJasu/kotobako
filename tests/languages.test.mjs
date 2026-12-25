import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

before(openDatabase);
after(cleanup);

test('every language has its own module and dictionary', async () => {
	const { LANGUAGES, language } = await load('/src/lib/languages/index.ts');
	const { rules } = await load('/src/lib/languages/server.ts');
	const folders = readdirSync('src/lib/languages', { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name);
	assert.deepEqual(folders.sort(), LANGUAGES.map((l) => l.toLowerCase()).sort());
	for (const l of LANGUAGES) {
		assert.ok(Intl.Segmenter.supportedLocalesOf(language(l).code).length, `${l} needs a code`);
		assert.ok(rules(l).packs.some((p) => !p.extra), `${l} needs a dictionary`);
		assert.ok(rules(l).packs.every((p) => p.language === l && p.sources.every((s) => ['wiktionary', 'sentences'].includes(s.format) || rules(l).parsers[s.format])));
	}
	for (const l of LANGUAGES) {
		const { writing, levels } = language(l);
		assert.ok(writing.menu && writing.title && writing.tables.every((t) => t.title && t.letters.length && t.letters.every((x) => !x || (x.letter && x.sound && (!x.word || x.meaning || language(l).explainsItself)))), `${l} letters`);
		assert.ok(!levels || (levels.about && levels.list.every(([n, label, difficulty]) => n && label && difficulty)), `${l} levels`);
		assert.equal(!!levels, rules(l).packs.some((p) => p.levels), `${l} levels need a list`);
	}
	assert.deepEqual([language('Klingon'), rules('Klingon').packs], [{}, []]);
});

test('every language has twelve words to try in the public preview', async () => {
	const { LANGUAGES } = await load('/src/lib/languages/index.ts'), { rules } = await load('/src/lib/languages/server.ts');
	for (const l of LANGUAGES) assert.equal(new Set(rules(l).samples?.split(' ')).size, 12, l);
});

test('shared code has no rules for single languages', async () => {
	const { LANGUAGES } = await load('/src/lib/languages/index.ts');
	const rule = new RegExp(`(===|!==|includes\\(|\\[)\\s*["'](${LANGUAGES.join('|')})["']`);
	for (const folder of ['src/lib', 'src/lib/server']) for (const f of readdirSync(folder).filter((f) => f.endsWith('.ts'))) {
		const line = readFileSync(`${folder}/${f}`, 'utf8').split('\n').find((l) => rule.test(l));
		assert.equal(line, undefined, `${folder}/${f} checks for a language; put that in src/lib/languages`);
	}
});

test('text is recognised by its letters', async () => {
	const { byAccents, byLetters } = await load('/src/lib/languages/index.ts');
	assert.deepEqual(['ねこ', '猫', '고양이', 'кот', 'cat'].map(byLetters), ['Japanese', 'Japanese', 'Korean', 'Russian', undefined]);
	assert.deepEqual(['niño', 'schön', 'cat'].map(byAccents), ['Spanish', 'German', undefined]);
});

test('alphabets are complete, and syllable tables have each syllable in its place', async () => {
	const { language } = await load('/src/lib/languages/index.ts');
	const tables = (l) => language(l).writing.tables;
	for (const [l, count, last] of [['English', 26, 'Z z'], ['German', 30, 'ß'], ['French', 26, 'Z z'], ['Spanish', 27, 'Z z'], ['Indonesian', 26, 'Z z'], ['Russian', 33, 'Я я'], ['Ukrainian', 33, 'Я я']]) {
		const { letters } = tables(l).find((t) => t.compact);
		assert.deepEqual([new Set(letters.map((x) => x.letter)).size, letters.at(-1).letter], [count, last], l);
		assert.ok(l === 'English' || letters.every((x) => x.name), `${l} letters have a name`);
	}
	// Where a syllable stands: 도 is ㄷ + ㅗ
	const at = (l, letter) => tables(l).filter((t) => t.heads).flatMap(({ heads: { rows, columns }, letters }) => {
		assert.equal(letters.length, rows.length * columns.length);
		const i = letters.findIndex((x) => x?.letter === letter);
		return i < 0 ? [] : [`${rows[Math.floor(i / columns.length)]} + ${columns[i % columns.length]}`];
	});
	assert.deepEqual(['가', '도', '히', '쓰'].map((s) => at('Korean', s)), [['ㄱ + ㅏ'], ['ㄷ + ㅗ'], ['ㅎ + ㅣ'], ['ㅆ + ㅡ']]);
	assert.deepEqual(['ba', 'zhuang', 'shi', 'xue', 'ju', 'yuan', 'you', 'wen', 'nü', 'er'].map((s) => at('Chinese', s)), [['b + a'], ['zh + uang'], ['sh + -i'], ['x + üe'], ['j + ü'], ['– + üan'], ['– + iu'], ['– + un'], ['n + ü'], ['– + er']]);
	const pinyin = tables('Chinese').filter((t) => t.heads).flatMap((t) => t.letters).filter(Boolean);
	assert.deepEqual([pinyin.length, new Set(pinyin.map((x) => x.letter)).size, new Set(pinyin.map((x) => x.word)).size], [398, 398, 398], 'none is lost, and each has a character of its own');
	const tones = (s) => pinyin.find((x) => x.letter === s).tones.map((t) => t.sound + t.word);
	assert.deepEqual([tones('ba'), tones('zhuang'), tones('nü')], [['bā八', 'bá拔', 'bǎ把', 'bà霸'], ['zhuāng装', 'zhuáng', 'zhuǎng', 'zhuàng状'], ['nǖ', 'nǘ', 'nǚ女', 'nǜ']]);
	assert.deepEqual(['gou', 'liu', 'gui', 'xue', 'lüe', 'er'].map((s) => tones(s)[1].slice(0, s.length)), ['góu', 'liú', 'guí', 'xué', 'lüé', 'ér'], 'the mark is on the right letter');
	assert.deepEqual(pinyin.filter((x) => !x.tones).map((x) => x.word), ['么', '呢'], 'only said without a tone');
	assert.ok(pinyin.every((x) => !x.tones || x.tones.some((t) => t.word === x.word)), 'the character in the table is one of its four tones');
});

test('grammar follows the language of the deck', async () => {
	const make = async (language) => (await call('decks', 'POST', { body: { name: `G ${language}`, language } })).body.id;
	const german = await make('German'), korean = await make('Korean'), auto = await make('Auto');
	const points = async (deck_id) => (await call('grammar', 'GET', { query: { deck_id } })).body;
	assert.deepEqual([(await points(german))[0].pattern, (await points(korean))[0].pattern, (await points(auto))[0].pattern], ['der / die / das', '-이에요 / 예요', '〜です'], 'Japanese where there is none');
	assert.equal((await call('grammar', 'POST', { body: { pattern: 'weil …', deck_id: german } })).status, 200);
	assert.equal((await call('grammar', 'POST', { body: { pattern: 'weil …', deck_id: korean } })).status, 400);
	assert.deepEqual((await points(german)).filter((p) => p.in_deck).map((p) => p.pattern), ['weil …']);
	const because = (await points(german)).find((p) => p.pattern === 'weil …').examples[0];
	assert.deepEqual(because.tokens.map((t) => [t.t, t.key]), [['Ich bleibe zu Hause, ', false], ['weil', true], [' ich krank bin.', false]]);
	const { body } = await call('grammar', 'POST', { body: { level: 1, language: 'Indonesian' } });
	const cards = (await call('cards', 'GET', { query: { deck_id: body.id } })).body;
	assert.deepEqual([cards.length, cards[0].language], [body.added, 'Indonesian']);
	assert.equal((await call('grammar', 'POST', { body: { level: 5, language: 'Indonesian' } })).status, 400);
});

test('makes a deck of the words used most', async () => {
	const text = (s) => ({ text: s, english: 'x' });
	const rows = [{ word: 'и', pos: 'conj', senses: [{ glosses: ['and'], examples: [text('кот и дом'), text('дом и сад')] }] }, { word: 'кот', pos: 'noun', senses: [{ glosses: ['tomcat'], examples: [text('кот спит')] }] },
		{ word: 'дом', pos: 'noun', senses: [{ glosses: ['house'], examples: [text('в до́ме кот'), text('дома стоят')] }], forms: ['доме', 'дома'].map((form) => ({ form, tags: ['x'] })) }, { word: 'сад', pos: 'noun', senses: [{ glosses: ['garden'] }] }, { word: 'х', pos: 'noun', senses: [{ glosses: ['(vulgar) x'] }] }];
	const lines = [...rows, ...Array.from({ length: 1000 }, (_, i) => ({ word: `ы${i}`, pos: 'noun', senses: [{ glosses: ['filler'], examples: [text(`${i}`)] }] }))].map((r) => JSON.stringify(r)).join('\n');
	await (await load('/src/lib/server/dictionaries.ts')).importPack('wiktionary-russian', [{ format: 'wiktionary', path: dictFile('ru-many.gz', lines) }]);
	const { body: offered } = await call('starter', 'GET', { query: { language: 'Russian' } });
	assert.deepEqual(offered.map((s) => s.label), ['Words 1–250', 'Words 251–500'], 'more only with more examples');
	assert.deepEqual((await call('starter', 'GET', { query: { language: 'French' } })).body, []);
	const { body } = await call('starter', 'POST', { body: { language: 'Russian', level: 1 } });
	const { id } = JSON.parse(body.trim().split('\n\n').at(-1).slice(6));
	assert.deepEqual((await call('cards', 'GET', { query: { deck_id: id } })).body.map((c) => c.word).sort(), ['дом', 'и', 'кот'], 'only words in more than one sentence');
	assert.equal((await call('starter', 'POST', { body: { language: 'Russian', level: 3 } })).status, 404);
});

test('Chinese decks have character pages, other languages none', async () => {
	const lines = '好 好 [hao3] /good/well/\n好 好 [hao4] /to be fond of/\n你好 你好 [ni3 hao3] /hello/\n好人 好人 [hao3 ren2] /good person/\n發 发 [fa1] /to send out/\n髮 发 [fa4] /hair/\n發明 发明 [fa1 ming2] /to invent/\n頭髮 头发 [tou2 fa5] /hair/';
	await (await load('/src/lib/server/dictionaries.ts')).importPack('cc-cedict', [{ format: 'cedict', path: dictFile('zh.gz', lines) }]);
	const { body: { id } } = await call('decks', 'POST', { body: { name: 'Z', language: 'Chinese' } });
	await call('dictionary', 'POST', { body: { word: '你好', deck_id: id } });
	assert.deepEqual((await call('kanji', 'GET', { query: { deck_id: id } })).body, [{ literal: '好', meanings: 'good, well, to be fond of', words: 1 }]);
	const { body } = await call('kanji', 'GET', { query: { deck_id: id, char: '好' } });
	assert.deepEqual([body.language, body.readings, body.words.map((w) => [w.word, w.in_deck]).sort()], ['Chinese', 'hǎo、hào', [['你好', true], ['好人', false]]]);
	assert.deepEqual(body.written, [], 'written the same in traditional Chinese');
	// 发 is 發 or 髮, and each has its own words
	const page = async (char) => { const { written, words } = (await call('kanji', 'GET', { query: { deck_id: id, char } })).body; return [written.map((w) => [w.label, ...w.characters]), words.map((w) => w.word).sort()]; };
	assert.deepEqual(await page('发'), [[['Traditional', '發', '髮']], ['发明', '头发']]);
	assert.deepEqual(await page('髮'), [[['Simplified', '发']], ['頭髮']]);
});

test('Russian words are found without their stress marks', async () => {
	const rows = [{ word: 'молоко́', pos: 'noun', senses: [{ glosses: ['milk'] }], forms: [{ form: 'молока́', tags: ['genitive'] }, { form: 'moloko', tags: ['romanization'] }] }];
	await (await load('/src/lib/server/dictionaries.ts')).importPack('wiktionary-russian', [{ format: 'wiktionary', path: dictFile('ru.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
	const { lookup } = await load('/src/lib/server/lookup.ts');
	const found = await lookup('молока', 'Russian');
	assert.deepEqual([found.word, found.reading, found.translation], ['молоко', 'moloko', 'milk']);
});
