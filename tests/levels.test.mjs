// Levels of words, and what depends on them: decks, bars on Progress, tags and difficulty
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, dir, load, openDatabase } from './setup.mjs';

let d, db;
before(async () => { db = await openDatabase(); d = await load('/src/lib/server/dictionaries.ts'); });
after(cleanup);

const noun = (word, meaning, extra = {}) => ({ word, pos: 'noun', senses: [{ glosses: [meaning], ...extra }] });
const wiktionary = (lang, rows) => d.importPack(`wiktionary-${lang.toLowerCase()}`, [{ format: 'wiktionary', path: dictFile(`${lang}.gz`, rows.map((r) => JSON.stringify(r)).join('\n')) }]);
function file(name, content) {
	const path = join(dir, name);
	writeFileSync(path, content);
	return path;
}
const list = (lang, ...files) => d.importPack(`levels-${lang.toLowerCase()}`, files.map((f, i) => ({ format: 'levels', path: file(`${lang}-${i}`, f.text ?? f), level: f.level, encoding: f.encoding })));
const look = async (lang, word) => (await call('dictionary', 'GET', { query: { word, lang } })).body;
const decks = async (language) => (await call('starter', 'GET', { query: { language } })).body.map((s) => `${s.name}: ${s.words}`);
const levelsOf = async (language, words) => Object.fromEntries(await Promise.all(words.map(async (w) => [w, (await look(language, w)).level])));

test('reads the word list of each language', async () => {
	await wiktionary('English', [noun('house', 'A building.'), noun('enrol', 'To join.'), noun('be', 'To exist.'), noun('exterior', 'The outside.'), noun('cat', 'An animal.')]);
	await list('English', 'headword,pos,CEFR,CoreInventory 1\nhouse,noun,A1,"a, b"\nhouse,verb,B2,\nenroll/enrol,verb,B2,\nis,be-verb,A1,\n', 'headword,pos,CEFR,notes\nexterior,noun,C1,\n');
	assert.deepEqual(await levelsOf('English', ['house', 'enrol', 'exterior', 'cat']), { house: 'A1', enrol: 'B2', exterior: 'C1', cat: null }, 'the easier of two levels');
	assert.deepEqual(await decks('English'), ['English A1: 1', 'English B2: 1', 'English C1: 1']);

	await wiktionary('German', [noun('Abend', 'evening'), noun('Büro', 'office')]);
	await list('German', { level: 1, text: '"Lemma","URL","Wortart"\n"%","https://www.dwds.de/wb/%25","Symbol"\n"Abend","https://www.dwds.de/wb/Abend","Substantiv"' }, { level: 2, text: '"Lemma","URL"\n"Büro","https://www.dwds.de/wb/B%C3%BCro"\n' });
	assert.deepEqual(await decks('German'), ['German A1: 1', 'German A2: 1']);

	await wiktionary('French', [noun('cœur', 'heart'), noun('abandon', 'desertion')]);
	await list('French', 'word\ttag\tA1\tA2\tB1\tB2\tC1\tC2\ttotal\tlevel\ncoeur\tNOM\t0\t0\t0\t0\t0\t0\t5\tA1\nabandon\tNOM\t0\t0\t0\t0\t0\t0\t9.4\tB2\n');
	assert.deepEqual(await levelsOf('French', ['cœur', 'abandon']), { cœur: 'A1', abandon: 'B2' });

	await wiktionary('Spanish', [noun('casa', 'house'), noun('sin embargo', 'however'), noun('valioso', 'valuable')]);
	const row = (word, kind, ...texts) => [word, kind, 1, 1, 1, 1, 1, 9, ...texts, 9].map((c) => `"${c}"`).join('\t');
	await list('Spanish', ['"word"\t"tag"', row('casa', 'NCF', 5, 5, 5, 5, 5), row('sin_embargo', 'RG', 1, 1, 0, 1, 0), row('valioso', 'AQ0', 0, 0, 1, 0, 0), row('perú', 'NP0', 9, 9, 9, 9, 9)].join('\n'));
	assert.deepEqual(await levelsOf('Spanish', ['casa', 'sin embargo', 'valioso']), { casa: 'A1', 'sin embargo': 'B1', valioso: null }, 'one text is not enough');

	await wiktionary('Russian', [noun('ёлка', 'fir tree'), noun('год', 'year')]);
	await list('Russian', `[\n  "елка",\n${'  "x",\n'.repeat(937)}  "год"\n]`);
	assert.deepEqual(await levelsOf('Russian', ['ёлка', 'год']), { ёлка: 'A1', год: 'A2' }, 'ё is written е in the list');
	assert.deepEqual(await decks('Russian'), ['Russian A1: 1', 'Russian A2: 1']);

	const used = file('uk-used', 'rank,lemma,pos,count\n5,рік,NOUN,9\n9,дім,NOUN,8\n12,Львів,PROPN,7\n');
	await d.importPack('wiktionary-ukrainian', [{ format: 'wiktionary', path: dictFile('uk.gz', [noun('рік', 'year'), noun('дім', 'house'), noun("здоро́в'я", 'health')].map((r) => JSON.stringify(r)).join('\n')) }, { format: 'usage', path: used }]);
	assert.deepEqual(await decks('Ukrainian'), ['Ukrainian words 1–250: 250', 'Ukrainian words 251–500: 250', 'Ukrainian words 501–1000: 500', 'Ukrainian words 1001–2000: 1000'], 'without levels, the words used most');
	const { starterWords } = await load('/src/lib/server/starter.ts');
	assert.deepEqual((await starterWords('Ukrainian', 1)).map((w) => w.word), ['рік', 'дім']);
	await list('Ukrainian', 'rank,lemma,pos,level,confidence,join\n5,рік,NOUN,A1,validated,pos-family\n70,здоров’я,NOUN,A2,validated,pos-family\n');
	assert.deepEqual(await levelsOf('Ukrainian', ['рік', 'дім', 'здоров’я']), { рік: 'A1', дім: null, 'здоров’я': 'A2' });
	assert.deepEqual(await decks('Ukrainian'), ['Ukrainian A1: 1', 'Ukrainian A2: 1']);

	await wiktionary('Korean', [noun('가구', 'furniture'), noun('부산', 'din, ruckus')]);
	const korean = Buffer.from([...'2986\t'].map((c) => c.charCodeAt(0)).concat([0xb0, 0xa1, 0xb1, 0xb8], [...'03\t'].map((c) => c.charCodeAt(0)), [0xb8, 0xed], [...'\t\tC\r\n\r\n'].map((c) => c.charCodeAt(0))));
	await list('Korean', { text: korean, encoding: 'euc-kr' });
	assert.equal((await look('Korean', '가구')).level, 'Advanced');

	await d.importPack('cc-cedict', [{ format: 'cedict', path: dictFile('zh.gz', '說 说 [shui4] /to persuade/\n說 说 [shuo1] /to speak; to talk/\n后 后 [hou4] /empress/\n後 后 [hou4] /later/\n一點 一点 [yi1 dian3] /a bit; a little/\n一點兒 一点儿 [yi1 dian3 r5] /erhua variant of 一點|一点[yi1 dian3]/') }]);
	await list('Chinese', { level: 1, text: '[{"s":"说","q":9},{"s":"后","q":3}]' });
	assert.deepEqual(await decks('Chinese'), ['HSK 1: 2']);
	const say = await look('Chinese', '说'), behind = await look('Chinese', '后');
	assert.deepEqual([say.reading, say.level, behind.translation, (await look('Chinese', '一点儿')).translation], ['shuō', 'HSK 1', 'back; behind; after', 'a bit; a little (erhua variant of 一点)'], 'everyday readings and meanings first');
});

test('makes a deck of a level and shows how much of it is learned', async () => {
	const { body } = await call('starter', 'POST', { body: { language: 'Chinese', level: 1 } });
	const { id, added } = JSON.parse(body.trim().split('\n\n').at(-1).slice(6));
	assert.equal(added, 2);
	const cards = (await call('cards', 'GET', { query: { deck_id: id } })).body;
	assert.deepEqual(cards.map((c) => [c.word, c.difficulty_hint]).sort(), [['后', 'beginner'], ['说', 'beginner']]);
	const bars = async (deck_id) => (await call('progress/levels', 'GET', { query: deck_id ? { deck_id } : {} })).body;
	assert.deepEqual((await bars(id)).map((l) => [l.language, l.levels]), [['Chinese', [{ label: 'HSK 1', total: 2, learned: 0 }]]]);
	await db.execute({ sql: "UPDATE cards SET repetitions=3 WHERE word='说' AND deck_id=?", args: [id] });
	await db.execute("INSERT INTO known_words (word, language) VALUES ('Abend','German')");
	assert.equal((await bars(id))[0].levels[0].learned, 1);
	const german = (await call('decks', 'POST', { body: { name: 'G', language: 'German' } })).body.id;
	assert.deepEqual((await bars(german))[0].levels.map((l) => [l.label, l.learned]), [['A1', 1], ['A2', 0]], 'words marked as known count');
	assert.deepEqual((await bars()).map((l) => l.language), ['Chinese'], 'all decks: the languages that have cards');
	const indonesian = (await call('decks', 'POST', { body: { name: 'I', language: 'Indonesian' } })).body.id;
	assert.deepEqual(await bars(indonesian), [], 'nothing without a dictionary');
});

test('removing the word list leaves the dictionary', async () => {
	await d.removePack('levels-german');
	assert.deepEqual([(await look('German', 'Abend')).translation, (await look('German', 'Abend')).level, await decks('German')], ['evening', null, []]);
});

test('French and Spanish nouns show their article', async () => {
	const n = (word, line, meaning, extra = {}) => ({ ...noun(word, meaning), head_templates: [{ expansion: `${word} ${line}` }], sounds: [{ ipa: '/x/' }], ...extra });
	const plural = (form) => ({ forms: [{ form, tags: ['plural'] }] });
	const h = (kind) => ({ categories: [`French terms with ${kind} h`] });
	await wiktionary('French', [n('maison', 'f (plural maisons)', 'house', plural('maisons')), n('cheval', 'm (plural chevaux)', 'horse', plural('chevaux')), n('eau', 'f (plural eaux)', 'water'), n('homme', 'm (plural hommes)', 'man', h('mute')), n('héros', 'm (invariable)', 'hero', h('aspirated')),
		n('homicide', 'm (plural homicides)', 'homicide'), n('hacker', 'm (plural hackers)', 'hacker'), n('élève', 'm or f by sense (plural élèves)', 'pupil'), n('gens', 'm pl (plural only)', 'people'), n('yaourt', 'm (plural yaourts)', 'yoghurt'), n('truc', '(invariable)', 'thing')]);
	await wiktionary('Spanish', [n('casa', 'f (plural casas)', 'house'), n('agua', 'f (plural aguas)', 'water'), n('águila', 'f (plural águilas)', 'eagle'), n('harina', 'f (uncountable)', 'flour'), n('amistad', 'f (plural amistades)', 'friendship'), n('árabe', 'm or f by sense (plural árabes)', 'Arab'),
		n('mar', 'm or f same meaning (plural mares)', 'sea'), n('gafas', 'f pl (plural only)', 'glasses')]);
	const shown = async (lang, words) => Promise.all(words.map(async (w) => (await look(lang, w)).reading.replace(' · /x/', '')));
	assert.deepEqual(await shown('French', ['maison', 'cheval', 'eau', 'homme', 'héros', 'homicide', 'hacker', 'élève', 'gens', 'yaourt', 'truc']),
		['la maison', 'le cheval, les chevaux', "l'eau (f)", "l'homme (m)", 'le héros', "l'homicide (m)", 'hacker (m)', "l'élève (m/f)", 'les gens (m, plural)', 'le yaourt', '/x/']);
	assert.deepEqual(await shown('Spanish', ['casa', 'agua', 'águila', 'harina', 'amistad', 'árabe', 'mar', 'gafas']), ['la casa', 'el agua (f)', 'el águila (f)', 'la harina', 'la amistad', 'el/la árabe', 'el/la mar', 'las gafas (plural)']);
	const { isCorrect } = await load('/src/lib/answer.ts');
	assert.ok(isCorrect("l'eau", ['eau'], 'French') && isCorrect('l’eau', ['eau'], 'French') && isCorrect('La maison', ['maison'], 'French') && isCorrect('la', ['la'], 'French') && !isCorrect('le', ['la'], 'French'));
	assert.ok(isCorrect('el agua', ['agua'], 'Spanish') && !isCorrect('el', ['agua'], 'Spanish'));
});

test('words made from another keep their own meaning', async () => {
	const made = (word, gloss, base) => ({ glosses: [gloss], form_of: [{ word: base }] });
	await wiktionary('German', [{ word: 'lehren', pos: 'verb', senses: [{ glosses: ['to teach'] }] }, { word: 'Lehrer', pos: 'noun', senses: [made('Lehrer', 'agent noun of lehren: one who teaches, teacher', 'lehren')] },
		{ word: 'essen', pos: 'verb', senses: [{ glosses: ['to eat'] }] }, { word: 'Essen', pos: 'noun', senses: [made('Essen', 'gerund of essen; “eating”', 'essen'), { glosses: ['meal'] }] },
		{ word: 'arbeiten', pos: 'verb', senses: [{ glosses: ['to work'] }] }, { word: 'Arbeiten', pos: 'noun', senses: [made('Arbeiten', 'gerund of arbeiten', 'arbeiten')] },
		{ word: 'weiß', pos: 'adj', senses: [{ glosses: ['white'] }], forms: [{ form: 'weiße', tags: ['strong'] }] }, noun('Weiße', 'white woman')]);
	assert.deepEqual([(await look('German', 'Lehrer')).translation, (await look('German', 'Essen')).meaning, (await look('German', 'Arbeiten')).word, (await look('German', 'weiße')).word], ['one who teaches, teacher', '1. meal\n2. eating', 'arbeiten', 'weiß']);
});
