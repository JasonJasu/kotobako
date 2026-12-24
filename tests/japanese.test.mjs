import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installJapanese, installPitch, installStrokes, load, openDatabase } from './setup.mjs';

let db, deck, present;
before(async () => {
	db = await openDatabase();
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	present = await load('/src/lib/languages/japanese/server/present.ts');
});
after(cleanup);

test('puts furigana over the kanji only', () => {
	assert.deepEqual(present.ruby('食べる', 'タベル'), [['食', 'た'], ['べる', null]]);
	assert.deepEqual(present.ruby('取り引き', 'とりひき'), [['取', 'と'], ['り', null], ['引', 'ひ'], ['き', null]]);
	assert.deepEqual(present.ruby('お茶', 'おちゃ'), [['お', null], ['茶', 'ちゃ']]);
	assert.deepEqual(present.ruby('ねこ', 'ねこ'), [['ねこ', null]]);
	assert.deepEqual(present.ruby('１０日', 'とおか'), [['１０日', 'とおか']], 'readings that do not line up go over the whole word');
});

test('sentences keep their text, and particles are not clickable', async () => {
	const tokens = await present.annotate('昼食を食べました。');
	assert.equal(tokens.map((t) => t.t).join(''), '昼食を食べました。');
	assert.deepEqual(tokens.map((t) => [t.t, t.click]), [['昼食', true], ['を', false], ['食べました', true], ['。', false]]);
	assert.deepEqual(tokens[2].ruby[0], ['食', 'た']);
});

test('reads numbers with their counters, and other known trouble spots', async () => {
	const read = async (text) => (await present.annotate(text)).map((t) => t.ruby.map(([a, r]) => r ?? a).join('')).join('');
	assert.equal(await read('姉が二人います。'), 'あねがふたりいます。');
	assert.equal(await read('七時から九時まで本を十冊読んだ。'), 'しちじからくじまでほんをじゅっさつよんだ。');
	assert.equal(await read('寝ている間に雨が降りそうです。'), 'ねているあいだにあめがふりそうです。');
	assert.equal(await read('日本の駅で電車を降りた。'), 'にほんのえきででんしゃをおりた。');
});

test('pitch accent is optional and matches the reading', async () => {
	const { installedLanguages } = await load('/src/lib/server/dictionaries.ts');
	const { pitchAccent } = await load('/src/lib/languages/japanese/server/pitch.ts');
	assert.equal(await pitchAccent('猫', 'ねこ'), null);
	assert.equal(await installPitch(), 6);
	assert.deepEqual(await installedLanguages(), [], 'it is not a dictionary');
	await installJapanese();
	assert.deepEqual(await pitchAccent('猫', 'ねこ'), [1]);
	assert.deepEqual([await pitchAccent('上手', 'じょうず'), await pitchAccent('上手', 'うわて')], [[3], [0]]);
	assert.deepEqual(await pitchAccent('ケーキ', null), [1, 0]);
	assert.deepEqual([await pitchAccent('ねこ', null), await pitchAccent('うわて', null)], [[1], [0]], 'a kana spelling uses the accent listed under its kanji');
	assert.equal(await pitchAccent('猫', 'きを'), null, 'never the accent of another reading');
	assert.deepEqual((await call('dictionary', 'GET', { query: { word: '食べた', lang: 'Japanese' } })).body.pitch, [2]);
});

test('every grammar point is complete and can be asked as a blank', async () => {
	const { grammarCard } = await load('/src/lib/languages/grammar.ts');
	const { LANGUAGES, language } = await load('/src/lib/languages/index.ts');
	const { rules } = await load('/src/lib/languages/server.ts');
	const { makeCloze } = await load('/src/lib/server/cloze.ts');
	assert.equal(rules('Japanese').grammar.length, 90);
	for (const lang of LANGUAGES) {
		const points = rules(lang).grammar ?? [];
		assert.equal(new Set(points.map((p) => p.pattern)).size, points.length, 'no duplicates');
		assert.deepEqual([...new Set(points.map((p) => p.level))], (language(lang).grammarLevels ?? []).map(([l]) => l), `every level of ${lang} has a name`);
		for (const p of points) {
			assert.ok(p.meaning && p.form && p.examples.length === 2 && p.examples.every((e) => e.en && /[。.!?！？]$/.test(e.text) && /[.!?]$/.test(e.en)), p.pattern);
			const cloze = await makeCloze(grammarCard(p, lang, true));
			assert.equal(cloze.before + cloze.answers[0] + cloze.after, p.examples[0].text);
		}
	}
});

test('studies grammar as cards', async () => {
	const { isCorrect } = await load('/src/lib/answer.ts');
	assert.ok(isCorrect('tekara', ['〜てから'], 'Japanese') && isCorrect('そうだ', ['〜そうだ（様子）'], 'Japanese'));
	await call('grammar', 'POST', { body: { pattern: '〜てから', deck_id: deck } });
	await call('grammar', 'POST', { body: { pattern: '〜てから', deck_id: deck } });
	const { body } = await call('grammar', 'GET', { query: { deck_id: deck } });
	assert.deepEqual(body.filter((p) => p.in_deck).map((p) => p.pattern), ['〜てから']);
	const [card] = (await call('cards', 'GET', { query: { deck_id: deck, queue: 'due', mode: 'cloze' } })).body;
	assert.equal(card.cloze.answers[0], 'てから');
	const made = await call('grammar', 'POST', { body: { level: 4 } });
	assert.equal((await call('cards', 'GET', { query: { deck_id: made.body.id } })).body.length, made.body.added);
	assert.equal((await call('grammar', 'POST', { body: { level: 4 } })).status, 409);
});

test('finds する verbs under their noun', async () => {
	const { findBaseForm } = await load('/src/lib/server/lookup.ts');
	for (const word of ['勉強する', '勉強した', '勉強しています', '勉強しなかった', '勉強できる']) {
		assert.equal(await findBaseForm(word, 'Japanese'), '勉強', word);
	}
	assert.equal(await findBaseForm('説明しました', 'Japanese'), '説明');
	assert.equal(await findBaseForm('不審車', 'Japanese'), null);
	const { body } = await call('dictionary', 'GET', { query: { word: '勉強した', lang: 'Japanese' } });
	assert.deepEqual([body.word, body.reading], ['勉強', 'べんきょう']);
});

test('conjugates verbs and adjectives', async () => {
	const { conjugate } = await load('/src/lib/languages/japanese/conjugate.ts');
	const forms = (word, kind) => Object.fromEntries(conjugate(word, kind).map((f) => [f.name, [f.yes, f.no]]));
	const te = { 書く: '書いて', 泳ぐ: '泳いで', 話す: '話して', 待つ: '待って', 死ぬ: '死んで', 遊ぶ: '遊んで', 読む: '読んで', 帰る: '帰って', 買う: '買って' };
	for (const [word, form] of Object.entries(te)) assert.equal(forms(word, 'godan')['て form'][0], form);
	const buy = forms('買う', 'godan');
	assert.deepEqual([buy.Present[1], buy.Past, buy.Polite[0], buy.Can, buy.Passive[0], buy['Make or let'][0], buy["Let's"][0], buy['If (ば)'], buy.Command],
		['買わない', ['買った', '買わなかった'], '買います', ['買える', '買えない'], '買われる', '買わせる', '買おう', ['買えば', '買わなければ'], ['買え', '買うな']]);
	const eat = forms('食べる', 'ichidan');
	assert.deepEqual([eat.Can[0], eat['Make or let'][1], eat.Command[0], eat['Want to']], ['食べられる', '食べさせない', '食べろ', ['食べたい', '食べたくない']]);
	assert.deepEqual([forms('行く', 'iku').Past[0], forms('問う', 'tou')['て form'][0], forms('くださる', 'honorific').Polite[0], forms('ある', 'aru').Present[1], forms('くれる', 'ichidan').Command[0]],
		['行った', '問うて', 'くださいます', 'ない', 'くれ']);
	assert.deepEqual([forms('くる', 'kuru').Present[1], forms('くる', 'kuru').Polite[0], forms('来る', 'kuru').Command[0]], ['こない', 'きます', '来い']);
	assert.deepEqual([forms('勉強する', 'suru').Can[0], forms('勉強する', 'suru').Past], ['勉強できる', ['勉強した', '勉強しなかった']]);
	assert.deepEqual([forms('いい', 'ii').Past, forms('高い', 'i').Present[1], forms('静か', 'na').Past[0]], [['よかった', 'よくなかった'], '高くない', '静かだった']);
});

test('the dictionary shows the forms with furigana', async () => {
	const get = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese' } })).body.conjugation;
	assert.deepEqual((await get('食べた')).find((f) => f.name === 'Past').no, [['食', 'た'], ['べなかった', null]]);
	assert.deepEqual((await get('行く')).find((f) => f.name === 'Past').yes, [['行', 'い'], ['った', null]]);
	assert.deepEqual((await get('勉強')).find((f) => f.name === 'Polite').yes, [['勉強', 'べんきょう'], ['します', null]]);
	assert.equal(await get('猫'), null);
	const kind = async (word, wordClass, reading) => present.conjugationKind(word, wordClass, reading);
	assert.deepEqual([await kind('帰る', 'verb', 'かえる'), await kind('見る', 'verb', 'みる'), await kind('割る', 'verb', 'わる'), await kind('来る', 'verb', 'くる'), await kind('出来る', 'verb', 'できる'), await kind('こする', 'verb'), await kind('愛する', 'verb', 'あいする')], ['godan', 'ichidan', 'godan', 'kuru', 'ichidan', 'godan', null]);
	assert.deepEqual([await kind('きれい', 'adjective'), await kind('かわいい', 'adjective'), await kind('いい', 'adjective')], ['na', 'i', 'ii']);
});

test('picks the everyday reading and offers the others', async () => {
	const get = async (word) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese' } })).body;
	assert.deepEqual([(await get('得る')).reading, (await get('私')).reading, (await get('抱く')).reading], ['える', 'わたし', 'だく']);
	assert.deepEqual((await get('得る')).others.map((o) => o.reading), ['うる']);
	assert.ok((await get('得る')).conjugation);
});

test('one kanji can have a card for each reading', async () => {
	const look = async (word, entry) => (await call('dictionary', 'GET', { query: { word, lang: 'Japanese', ...(entry && { entry }) } })).body;
	assert.deepEqual([(await look('日本')).also_read, (await look('故郷')).also_read, (await look('辛い')).also_read], [['にっぽん'], ['ふるさと'], []]);
	const { alsoAccepted } = await load('/src/lib/answer.ts');
	assert.deepEqual(alsoAccepted(await look('日本')), ['にっぽん']);
	assert.deepEqual(alsoAccepted({ also_read: ['ふるさと'], other_cards: ['ふるさと'] }), [], 'asked by its own card');
	const deck = (await call('decks', 'POST', { body: { name: 'Readings', language: 'Japanese' } })).body.id;
	const hot = await look('辛い');
	const other = hot.others[0].entry_id;
	const save = (entry) => call('dictionary', 'POST', { body: { word: '辛い', deck_id: deck, entry } });
	const a = (await save(hot.entry_id)).body;
	assert.equal((await look('辛い', other)).in_deck, false);
	const b = (await save(other)).body;
	assert.ok(!b.already && a.id !== b.id);
	assert.equal((await save(other)).body.already, true);
	const cards = (await call('cards', 'GET', { query: { deck_id: deck, queue: 'practice' } })).body.concat((await call('cards', 'GET', { query: { deck_id: deck, queue: 'due' } })).body);
	assert.deepEqual(cards.find((c) => c.reading === 'からい').other_cards, ['つらい']);
	const above = async (reading, text) => (await present.annotate(text, { word: '辛い', reading })).flatMap((t) => t.ruby).find((r) => r[0] === '辛')[1];
	assert.deepEqual([await above('からい', 'このカレーは辛すぎる。'), await above('からい', '辛かった。'), await above('つらい', '辛かった。')], ['から', 'から', 'つら']);
	// Both survive the trash and an Anki file
	const { trashCard, restoreCard } = await load('/src/lib/server/trash.ts');
	await trashCard(b.id);
	assert.equal(await restoreCard(b.id), null);
	const copy = (await call('decks', 'POST', { body: { name: 'Copy', language: 'Japanese' } })).body.id;
	const file = [{ word: '辛い', reading: 'からい' }, { word: '辛い', reading: 'つらい' }, { word: '辛い' }];
	assert.deepEqual((await call('anki', 'POST', { body: { deck_id: copy, cards: file } })).body, { added: 2, skipped: 1 });
	const saved = (await call('cards', 'GET', { query: { deck_id: copy } })).body;
	assert.equal(saved.find((c) => c.reading === 'つらい').translation, 'painful; bitter');
});

test("conjugation follows the dictionary's word types", async () => {
	const kind = present.conjugationKind;
	assert.deepEqual([await kind('怠い', 'adjective', 'だるい'), await kind('断固', 'adjective', 'だんこ')], ['i', null]);
	assert.deepEqual([await kind('得る', 'verb', 'える'), await kind('得る', 'verb', 'うる'), await kind('重んずる', 'verb', 'おもんずる')], ['ichidan', null, null]);
	assert.deepEqual([await kind('する', 'verb'), await kind('為る', 'verb', 'する')], ['suru', null], 'written unlike する');
	const table = (word, reading) => present.conjugation({ word, reading, word_class: 'noun' });
	assert.ok(await table('勉強', 'べんきょう'));
	assert.equal(await table('お手洗い', 'おてあらい'), null);
	// Another reading, and another word with the same spelling and reading, don't take する from it
	const db = await (await load('/src/lib/server/dict-db.ts')).getDictDB();
	await db.execute("INSERT INTO forms (language, form, rank, entry_id, reading, pack) VALUES ('Japanese','勉強',50,9001,'べつよみ','x'), ('Japanese','勉強',51,9002,'べんきょう','x')");
	assert.equal(await table('勉強', 'べつよみ'), null);
	assert.equal(await present.conjugation({ word: '勉強', reading: 'べんきょう', word_class: 'noun', entry_id: 9002 }), null);
	assert.ok(await table('勉強', 'べんきょう'));
	await db.execute("DELETE FROM forms WHERE pack='x'");
	// Not in the dictionary: a careful guess
	assert.deepEqual([await kind('気がある', 'verb', 'きがある'), await kind('軽んずる', 'verb', 'かろんずる'), await kind('漠然', 'adjective', 'ばくぜん')], ['aru', null, null]);
});

test('stroke order and searching kanji by parts', async () => {
	assert.equal((await call('strokes', 'GET', { query: { char: 'あ', lang: 'Japanese' } })).status, 404);
	assert.equal((await call('kanji/parts', 'GET')).status, 404);
	assert.equal(await installStrokes(), 3);
	assert.equal((await call('strokes', 'GET', { query: { char: 'あ', lang: 'Japanese' } })).body.length, 3);
	const all = (await call('kanji/parts', 'GET')).body;
	assert.equal(all.parts.find((p) => p.part === '艾').label, '艹');
	const field = (await call('kanji/parts', 'GET', { query: { parts: '田' } })).body;
	assert.deepEqual(field.kanji.map((k) => k.literal).sort(), ['審', '猫']);
	const cat = (await call('kanji/parts', 'GET', { query: { parts: '田艾' } })).body;
	assert.deepEqual([cat.kanji.map((k) => k.literal), cat.possible.sort()], [['猫'], ['犯', '田', '艾'].sort()]);
});
