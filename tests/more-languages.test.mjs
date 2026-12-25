// French, Spanish, Russian, Ukrainian and Korean, each with a few words that need its rules
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, dir, load, openDatabase } from './setup.mjs';

function textFile(name, content) {
	const path = join(dir, name);
	writeFileSync(path, content);
	return path;
}

const entry = (word, pos, glosses, forms = [], examples = []) => ({ word, pos, senses: glosses.map((x, i) => ({ glosses: [x], ...(i === 0 && { examples }) })), forms: forms.map((form) => ({ form, tags: ['x'] })) });
// How often words are used, for the languages whose dictionary comes with a list of it
const USED = { Ukrainian: 'rank,lemma,pos,count\n82,робота,NOUN,9\n1931,робот,NOUN,1\n33,мати,VERB,20\n400,чоловік,NOUN,5' };
const formOf = (word, pos, gloss, base, forms = []) => ({ word, pos, senses: [{ glosses: [gloss], form_of: [{ word: base }] }], forms: forms.map((form) => ({ form, tags: ['x'] })) });
const WORDS = {
	French: [entry('devenir', 'noun', ['future']), entry('eau', 'noun', ['water']), entry('être', 'verb', ['to be'], ['suis']), formOf('est', 'verb', 'third-person singular of être', 'être'), entry('est', 'adj', ['east']), entry('école', 'noun', ['school']), entry('été', 'noun', ['summer']),
		entry('donner', 'verb', ['to give'], ['donne']), entry('le', 'article', ['the']), formOf('la', 'article', 'feminine of le: the', 'le'), entry('la', 'pron', ['her, it']), entry('cœur', 'noun', ['heart']), entry('coeur', 'noun', ['nonstandard spelling of cœur']),
		entry('devenir', 'verb', ['to become']), formOf('devenu', 'verb', 'past participle of devenir', 'devenir', ['devenue']), entry('son', 'noun', ['sound']), entry('son', 'det', ['his, her']), entry('côte', 'noun', ['coast']), entry('côté', 'noun', ['side']), entry('cote', 'noun', ['rating']),
		entry('France', 'name', ['France (a country located primarily in Western Europe)']), entry('Dupont', 'name', ['a surname']), { word: 'formeux', pos: 'adj', senses: [{ glosses: ['beautiful'], raw_glosses: ['(archaic) beautiful'] }] }, entry('beau', 'adj', ['handsome'])],
	Spanish: [entry('día', 'noun', ['day']), entry('dia', 'noun', ['misspelling of día']), entry('niño', 'noun', ['child']), entry('bueno', 'adj', ['good'], ['buena']), entry('buena', 'noun', ['inheritance']), entry('haber', 'verb', ['to have']), formOf('hay', 'verb', 'third-person singular of haber', 'haber'),
		formOf('me', 'pron', 'accusative of yo: me', 'yo'), entry('yo', 'pron', ['I']), entry('te', 'noun', ['The name of the Latin script letter T/t.']), entry('te', 'pron', ['yourself'])],
	Russian: [entry('го́род', 'noun', ['city'], ['го́роду']), entry('идти́', 'verb', ['to go'], ['идёт']), entry('идет', 'verb', ['alternative spelling of идёт (idjót)']), entry('чёрный', 'adj', ['black']), entry('и', 'noun', ['The name of the Cyrillic script letter И.']), entry('и', 'conj', ['and'], [], [{ text: 'Он идёт в го́род.', english: 'He is going to the city.' }]),
		entry('здравствуйте', 'intj', ['hello']), entry('он', 'pron', ['he'], Array.from({ length: 95 }, (_, i) => (i ? `x${i}` : 'мне'))), entry('я', 'pron', ['I']), formOf('мне', 'pron', 'dative of я (ja)', 'я')],
	Ukrainian: [entry('робо́та', 'noun', ['work'], ['робо́ти']), entry('дити́на', 'noun', ['child (a male or female child)', 'offspring']), { ...entry('ка́тер', 'verb', ['cutter', 'motorboat']), head_templates: [{ name: 'uk-noun', expansion: 'ка́тер' }] }, { ...entry('вказаний', 'verb', ['pointed']), head_templates: [{ name: 'head' }] }, { ...entry('дрібни́й', 'adj', ['small']), senses: [{ glosses: ['fractional'], tags: ['rare'] }, { glosses: ['[with genitive]'] }, { glosses: ['small'] }] }, entry('кома́нда', 'noun', ['command, order', 'team, crew, party', 'crew, staff']), entry('ку́ти', 'verb', ['alternative form of кува́ти (kuváty) to forge']), entry('тіка́ти', 'verb', ['to tick (of a clock)']), entry('тіка́ти', 'verb', ['to run away, to flee']), entry('ро́бот', 'noun', ['robot', 'automaton'], ['робо́ти']), entry("сім'я́", 'noun', ['family, household'], ["сім'ї́"]), entry("сі́м'я", 'noun', ['seed']), entry('створювати', 'verb', ['to create'], ['ство́рює']), entry('розташувати', 'verb', ['to place'], ['розташо́ваний']),
		entry('учи́тель', 'noun', ['teacher']), entry('вчи́тель', 'noun', ['alternative form of учи́тель (učýtelʹ): teacher']), entry('іти́', 'verb', ['to go (on foot)']), entry('йти', 'verb', ['alternative form of іти́ (itý)']), entry('брита́нець', 'noun', ['Briton']), formOf('брита́нка', 'noun', 'female equivalent of брита́нець (brytánecʹ, “British”)', 'британець'),
		entry('ма́ти', 'noun', ['mother']), entry('ма́ти', 'verb', ['to have'], ['ма́є']), entry('ма́тиме', 'verb', ['third-person singular synthetic future indicative of ма́ти impf (máty)']), entry('міні́стр', 'noun', ['minister']), entry('міні́стер', 'noun', ['1928–1933 spelling of міні́стр (minístr)']), entry('будь-хто́', 'pron', ['anyone'], ['будь-кого́', 'no-table-tags']),
		entry('ґа́нок', 'noun', ['porch']), entry('ґра́ти', 'noun', ['bars, grating']), entry('гра́ти', 'verb', ['to play a musical instrument']), entry('чолові́к', 'noun', ['man']), entry('волови́к', 'noun', ['ox driver']), entry('кі́шка', 'noun', ['female cat'], [], [{ text: 'Synonym: ки́ця' }, { text: 'ку́рка + -ячий → ку́рячий' }, { text: 'Кі́шка спить.', english: 'The cat is asleep.' }]),
		{ ...entry('він', 'pron', ['he']), forms: [{ form: 'vin', tags: ['romanization'] }, { form: 'no-table-tags', tags: ['table-tags'] }, ...Array.from({ length: 65 }, (_, i) => ({ form: i ? `x${i}` : 'мене', tags: ['x'] }))] }, entry('я', 'pron', ['I']), formOf('мене́', 'pron', 'genitive/accusative of я (ja)', 'я')],
	Korean: [entry('듣다', 'verb', ['to hear'], ['들으면', '들을']), entry('들다', 'verb', ['to lift'], ['들면', '들', '드세요']), entry('드시다', 'verb', ['to eat (respectful)'], ['드세요']), entry('배우다', 'verb', ['to learn'], ['배울']), entry('약', 'noun', ['medicine']), entry('약다', 'adj', ['shrewd'], ['약을']), entry('깨끗하다', 'adj', ['clean'], ['깨끗해']), entry('시작하다', 'verb', ['to begin'], ['시작합니다']), entry('어리다', 'adj', ['young'], ['어렸다']), entry('주다', 'verb', ['to give'], ['줄']), entry('물다', 'verb', ['to bite']), entry('물고기', 'noun', ['fish']), entry('앉다', 'verb', ['to sit'], ['앉아']), entry('집', 'noun', ['house']), entry('학교', 'noun', ['school']), entry('사람', 'noun', ['person']), entry('물', 'noun', ['water']), entry('묻다', 'verb', ['to ask'], ['물을']), entry('먹다', 'verb', ['to eat'], ['먹는', '먹었다']), entry('먹', 'noun', ['ink stick']), entry('나', 'pron', ['I']), entry('나는', 'pron', ['topic-marked form of 나 (na): see -은 (-eun)']),
		entry('나다', 'verb', ['to be born'], ['나는']), entry('있다', 'adj', ['to be'], ['있었다']), entry('좋다', 'adj', ['to be good'], ['좋아요']), entry('좋아요', 'noun', ['(social media) like']), entry('가다', 'verb', ['to go'], ['간다', '갈']), entry('갈다', 'verb', ['to grind', 'to change', 'to plow'], ['간다']), entry('보다', 'verb', ['to see']), entry('이야기', 'noun', ['story']), entry('얘기', 'noun', ['contraction of 이야기 (iyagi): story']), entry('난', 'syllable', ['亂: revolt'])]
};
before(async () => {
	await openDatabase();
	const d = await load('/src/lib/server/dictionaries.ts');
	for (const [l, rows] of Object.entries(WORDS)) await d.importPack(`wiktionary-${l.toLowerCase()}`, [{ format: 'wiktionary', path: dictFile(`${l}.gz`, rows.map((r) => JSON.stringify(r)).join('\n')) }, ...(USED[l] ? [{ format: 'usage', path: textFile(`${l}.csv`, USED[l]) }] : [])]);
});
after(cleanup);

const look = async (lang, word) => (await call('dictionary', 'GET', { query: { word, lang } })).body;
async function leadsTo(lang, expected) {
	const found = {};
	for (const word of Object.keys(expected)) found[word] = (await look(lang, word)).word;
	assert.deepEqual(found, expected);
}

test('French: short words in front, forms and missing accents', async () => {
	await leadsTo('French', { "l'eau": 'eau', 'l’eau': 'eau', "qu'est-ce": 'être', 'donne-moi': 'donner', est: 'être', suis: 'être', ecole: 'école', ete: 'été', coeur: 'cœur', devenue: 'devenir', La: 'la', France: 'France' });
	assert.equal((await look('French', 'devenue')).translation, 'to become', 'not "future"');
	assert.equal((await look('French', 'la')).translation, 'feminine of le: the');
	assert.equal((await look('French', 'son')).translation, 'his, her');
	assert.ok((await look('French', 'est')).own_entry, 'east stays one click away');
	assert.deepEqual((await look('French', 'cote')).alike.map((w) => w.word).sort(), ['côte', 'côté']);
	assert.ok((await look('French', 'Dupont')).error);
	assert.equal((await look('French', 'beautiful')).matches[0].word, 'beau');
});

test('Spanish: accents and everyday meanings', async () => {
	await leadsTo('Spanish', { dia: 'día', nino: 'niño', buena: 'bueno', me: 'me' });
	assert.deepEqual([(await look('Spanish', 'hay')).translation, (await look('Spanish', 'me')).translation, (await look('Spanish', 'te')).translation], ['there is; there are', 'accusative of yo: me', 'yourself']);
});

test('Russian: stress marks, ё and pronouns', async () => {
	await leadsTo('Russian', { 'го́роду': 'город', городу: 'город', идет: 'идти', черный: 'чёрный', мне: 'я' });
	const and = await look('Russian', 'и');
	assert.equal(and.translation, 'and');
	assert.deepEqual(and.words, ['идти', 'город'], 'words in its example are found');
	assert.deepEqual((await look('Russian', 'здраствуйте')).suggestions, ['здравствуйте']);
	const { isCorrect } = await load('/src/lib/answer.ts');
	assert.ok(isCorrect('городу', ['го́роду'], 'Russian') && isCorrect('черный', ['чёрный'], 'Russian') && !isCorrect('город', ['го́роду'], 'Russian'));
	const { makeCloze } = await load('/src/lib/server/cloze.ts');
	assert.equal((await makeCloze({ word: 'город', reading: null, language: 'Russian', examples: ['Я иду́ в го́род.\nI am going to the city.'] })).answers[0], 'го́род');
});

test('Ukrainian: stress marks, apostrophes, forms and spellings', async () => {
	await leadsTo('Ukrainian', { 'робо́та': 'робота', роботи: 'робота', 'сім’я': "сім'я", 'сімʼї': "сім'я", сімя: "сім'я", створюється: 'створювати', розташовані: 'розташувати', має: 'мати', матиме: 'мати', міністер: 'міністр', 'будь-кого': 'будь-хто', ганок: 'ґанок', мене: 'я' });
	const said = async (word) => (await look('Ukrainian', word)).translation;
	assert.deepEqual(await Promise.all(["сім'я", 'мати', 'вчитель', 'йти', 'британка', 'грати', 'кути', 'тікати'].map(said)),
		['family, household', 'to have', 'teacher (alternative form of учитель)', 'to go (on foot) (alternative form of іти)', 'British (female equivalent of британець)', 'to play', 'to forge (alternative form of кувати)', 'to run away, to flee']);
	assert.equal((await look('Ukrainian', 'він')).reading, 'vin');
	assert.equal((await look('Ukrainian', 'дитина')).meaning, '1. child\n2. offspring', 'the same meaning only once');
	assert.equal((await look('Ukrainian', 'команда')).meaning, '1. team; crew; command, order\n2. crew, staff', 'and only when it is mostly the same');
	assert.deepEqual(await Promise.all(['катер', 'вказаний'].map(async (w) => (await look('Ukrainian', w)).word_class)), ['noun', 'adjective'], 'wrong labels are put right');
	assert.equal((await look('Ukrainian', 'дрібний')).meaning, '1. small\n2. fractional', 'rare meanings last, and none that is only a note');
	assert.deepEqual((await look('Ukrainian', 'грати')).alike.map((w) => w.word), ['ґрати']);
	assert.equal((await look('Ukrainian', 'чоловик')).suggestions[0], 'чоловік', 'и and і are easily mixed up');
	assert.deepEqual((await look('Ukrainian', 'кішка')).examples, ['Кі́шка спить.\nThe cat is asleep.'], 'only sentences');
	assert.equal((await look('Ukrainian', 'to work')).matches?.[0].word ?? 'робота', 'робота');
	const { isCorrect } = await load('/src/lib/answer.ts');
	assert.ok(isCorrect('сім’я', ["сім'я"], 'Ukrainian') && isCorrect('робота', ['робо́та'], 'Ukrainian') && !isCorrect('ганок', ['ґанок'], 'Ukrainian'));
	const { detectLanguage } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual(await Promise.all(['їжа', 'робота', 'город', 'щось', 'чёрный'].map((w) => detectLanguage(w))), ['Ukrainian', 'Ukrainian', 'Russian', 'Russian', 'Russian'], 'shared letters: the language that has the word');
});

test('Korean: endings of nouns and verbs', async () => {
	await leadsTo('Korean', { 집에: '집', 학교에서: '학교', 학교가: '학교', 사람들에게는: '사람', 물을: '물', 먹는: '먹다', 나는: '나', 내가: '나', 난: '나', 있었던: '있다', 있지만: '있다', 보았다: '보다', 좋아요: '좋다', 간다: '가다', 얘기를: '이야기' });
	await leadsTo('Korean', { 들으면서: '듣다', 들을수록: '듣다', 배울수록: '배우다', 갈까요: '가다', 먹으러: '먹다', 먹자마자: '먹다', 앉아도: '앉다', 깨끗해졌어요: '깨끗하다', 시작합시다: '시작하다', 어렸을: '어리다', 줬어요: '주다', 먹기로: '먹다', 있다가: '있다', 드세요: '드시다' });
	await leadsTo('Korean', { 약을: '약', 물고기가: '물고기', 물고기도: '물고기', 물고기다: '물고기' });
	assert.ok((await look('Korean', '학교이')).error, '이 follows a consonant');
	const { makeCloze } = await load('/src/lib/server/cloze.ts');
	assert.deepEqual(await makeCloze({ word: '집', reading: 'jip', language: 'Korean', examples: ['저는 집에 가요.\nI go home.'] }), { before: '저는 ', after: '에 가요.', en: 'I go home.', answers: ['집', 'jip'] });
});

test('words of other alphabets typed in Latin letters', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const add = (lang, rows) => importPack(`wiktionary-${lang.toLowerCase()}`, [{ format: 'wiktionary', path: dictFile(`${lang}-2.gz`, rows.map((r) => JSON.stringify(r)).join('\n')) }, ...(USED[lang] ? [{ format: 'usage', path: textFile(`${lang}-2.csv`, USED[lang]) }] : [])]);
	const first = async (lang, expected) => {
		const found = {};
		for (const typed of Object.keys(expected)) { const d = await look(lang, typed); found[typed] = d.matches?.[0]?.word ?? null; }
		assert.deepEqual(found, expected);
	};
	await add('Russian', [entry('приве́т', 'intj', ['hello']), entry('большо́й', 'adj', ['big']), entry('писа́ть', 'verb', ['to write']), entry('кни́га', 'noun', ['book'], ['кни́ги']), entry('хорошо́', 'adv', ['well']), entry('что', 'pron', ['what']), entry('ещё', 'adv', ['still']),
		entry('счастье', 'noun', ['happiness']), entry('объект', 'noun', ['object']), entry('Москва', 'name', ['Moscow (the capital city of Russia)']), entry('вода', 'noun', ['water']), entry('красивый', 'adj', ['beautiful']), entry('я', 'pron', ['I']), entry('ты', 'pron', ['you'])]);
	await first('Russian', { privet: 'привет', bolshoy: 'большой', "bol'šój": 'большой', pisat: 'писать', knigi: 'книга', khorosho: 'хорошо', horosho: 'хорошо', xorošó: 'хорошо', chto: 'что', shto: 'что', yeshchyo: 'ещё', eshche: 'ещё', schastye: 'счастье',
		obyekt: 'объект', moskva: 'Москва', krasivyy: 'красивый', krasiviy: 'красивый', 'ya ty': 'я', water: 'вода', xyz: null });
	await add('Ukrainian', [entry('дя́кую', 'intj', ['thank you']), entry("сім'я́", 'noun', ['family']), entry('хліб', 'noun', ['bread']), entry('га́рний', 'adj', ['beautiful']), entry('зна́ти', 'verb', ['to know'], ['зна́ю']), entry('Ки́їв', 'name', ['Kyiv (the capital city of Ukraine)']), entry('мі́сяць', 'noun', ['moon'])]);
	await first('Ukrainian', { dyakuyu: 'дякую', diakuiu: 'дякую', simya: "сім'я", khlib: 'хліб', hlib: 'хліб', harnyi: 'гарний', garnyy: 'гарний', znaiu: 'знати', kyiv: 'Київ', misyats: 'місяць' });
	await add('Korean', [entry('친구', 'noun', ['friend']), entry('안녕', 'intj', ['hello']), entry('학교', 'noun', ['school']), entry('없다', 'adj', ['to not exist'], ['없어요']), entry('좋다', 'adj', ['to be good'], ['좋아요']), entry('감사합니다', 'intj', ['thank you']), entry('독립', 'noun', ['independence']),
		entry('같이', 'adv', ['together']), entry('먹다', 'verb', ['to eat'], ['먹었어요']), entry('많이', 'adv', ['a lot']), { ...entry('-나 보다', 'suffix', ['it seems']), forms: [{ form: 'boda', tags: ['alternative'] }] }, entry('보다', 'verb', ['to see']), entry('사람', 'noun', ['person']), entry('saram', 'romanization', ['romanization of 사람']), entry('한국', 'name', ['Korea (a country in East Asia)']), entry('OK', 'intj', ['good'])]);
	await first('Korean', { chingu: '친구', "chin'gu": '친구', annyeong: '안녕', anyong: '안녕', hakgyo: '학교', hakkyo: '학교', hakgyoeseo: '학교', eopseoyo: '없다', jota: '좋다', joayo: '좋다', gamsahamnida: '감사합니다', kamsahamnida: '감사합니다', dongnip: '독립', gachi: '같이',
		meogeosseoyo: '먹다', manhi: '많이', mani: '많이', boda: '보다', friend: '친구', 'chingu annyeong': '친구', saram: '사람', 'hanguk saram': '한국', xyz: null });
	assert.equal((await look('Korean', 'OK')).word, 'OK', 'a word that Korean writes like that');
});

test('answers may be typed in Latin letters', async () => {
	const { isCorrect } = await load('/src/lib/answer.ts');
	const judge = (lang, card, answers) => Object.fromEntries(answers.map((a) => [a, isCorrect(a, card, lang)]));
	assert.deepEqual(judge('Chinese', ['朋友', 'péng you'], ['pengyou', 'peng you', 'peng2you5', 'péngyǒu', '朋友', 'pěngyou', 'pengyu', '']), { pengyou: true, 'peng you': true, peng2you5: true, péngyǒu: true, 朋友: true, pěngyou: false, pengyu: false, '': false });
	assert.deepEqual(judge('Chinese', ['女', 'nǚ'], ['nv', 'nü', 'nv3', 'nv4', 'nu']), { nv: true, nü: true, nv3: true, nv4: false, nu: false });
	assert.deepEqual(judge('Korean', ['친구', "chin'gu"], ['친구', 'chingu', 'saram']), { 친구: true, chingu: true, saram: false });
	assert.deepEqual(judge('Russian', ['привет', 'privét'], ['Привет', 'privet', 'poka']), { Привет: true, privet: true, poka: false });
	assert.deepEqual(judge('Ukrainian', ["сім'я", "simʺja"], ['сімя', 'simya', 'mova']), { сімя: false, simya: true, mova: false });
});

test('accents may be left out of French and Spanish answers', async () => {
	const { isCorrect, missingAccents } = await load('/src/lib/answer.ts');
	const judge = (lang, card, answers) => answers.map((a) => (isCorrect(a, card, lang) ? missingAccents(a, card, lang) ?? 'right' : 'wrong'));
	assert.deepEqual(judge('French', ['étudiante', "l'étudiante (f) · /e.ty.djɑ̃t/"], ['étudiante', 'etudiante', "l'etudiante", 'une Etudiante', 'ètudiante', 'etudiant', '']), ['right', 'étudiante', 'étudiante', 'étudiante', 'wrong', 'wrong', 'wrong']);
	assert.deepEqual(judge('French', ['élève'], ['eleve', 'éleve', 'éléve']), ['élève', 'élève', 'wrong']);
	assert.deepEqual(judge('French', ['cœur'], ['coeur', 'cœur', 'cour', 'couer']), ['cœur', 'right', 'wrong', 'wrong']);
	assert.deepEqual(judge('French', ['garçon'], ['garcon']), ['garçon']);
	assert.deepEqual(judge('French', ['ou'], ['où']), ['wrong'], 'an accent too many');
	assert.deepEqual(judge('Spanish', ['año'], ['ano', 'el ano', 'año', 'anos']), ['año', 'año', 'right', 'wrong']);
	assert.deepEqual(judge('Spanish', ['habló', 'hablar'], ['hablo', 'hablar']), ['habló', 'right'], 'the form in the sentence');
	assert.deepEqual(judge('Spanish', ['pingüino'], ['pinguino']), ['pingüino']);
	assert.deepEqual(judge('German', ['schön'], ['schon', 'schoen']), ['wrong', 'right'], 'another word in German');
});

test('old meanings come last', async () => {
	const { oldLast, everydayFirst } = await load('/src/lib/languages/shared.ts');
	const e = (...senses) => ({ word: 'x', reading: null, jlpt: null, word_class: 'noun', rank: 0, senses: JSON.stringify(senses) }), first = (entries) => JSON.parse(entries[0].senses)[0];
	assert.equal(first(oldLast([e('(archaic) noble', 'kind')])), 'kind');
	assert.equal(first(oldLast([e('(vulgar) a'), e('kiss')])), 'kiss', 'whole entries too');
	assert.equal(first(oldLast([e('(vulgar in some areas) to give birth', 'to think up')])), '(vulgar in some areas) to give birth');
	assert.equal(first(oldLast([e('(dated) only this')])), '(dated) only this');
	assert.equal(first(everydayFirst(undefined, { Lift: 'lift; elevator' })('Lift', [e('(dated) lift', 'short for others')])), 'lift; elevator');
	assert.deepEqual(everydayFirst()('nothing', []), []);
});

test('words for women are words of their own in Spanish and French', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const woman = (word, gloss, base, pos = 'noun') => ({ word, pos, senses: [{ glosses: [gloss], form_of: [{ word: base }] }] });
	await importPack('wiktionary-spanish', [{ format: 'wiktionary', path: dictFile('es3.gz', [entry('profesor', 'noun', ['professor', 'teacher'], ['profesora']), woman('profesora', 'female equivalent of profesor (“teacher”)', 'profesor'), entry('amigo', 'noun', ['friend']), woman('amiga', 'female equivalent of amigo, friend', 'amigo'),
		entry('paca', 'noun', ['bale']), woman('paca', 'feminine singular of paco', 'paco'), entry('paco', 'noun', ['cop']), entry('rojo', 'adj', ['red']), woman('roja', 'feminine singular of rojo', 'rojo', 'adj')].map((r) => JSON.stringify(r)).join('\n')) }]);
	const found = {}; for (const w of ['profesora', 'amiga', 'paca', 'roja']) { const d = await look('Spanish', w); found[w] = [d.word, d.translation]; }
	assert.deepEqual(found, { profesora: ['profesora', 'teacher (female)'], amiga: ['amiga', 'friend'], paca: ['paca', 'bale'], roja: ['rojo', 'red'] });
	await importPack('wiktionary-french', [{ format: 'wiktionary', path: dictFile('fr3.gz', [entry('avocat', 'noun', ['lawyer']), woman('avocate', 'female equivalent of avocat', 'avocat'), entry('étudiant', 'noun', ['student']), woman('étudiante', 'feminine singular of étudiant', 'étudiant')].map((r) => JSON.stringify(r)).join('\n')) }]);
	assert.deepEqual([(await look('French', 'avocate')).translation, (await look('French', 'étudiante')).translation], ['lawyer (female)', 'student (female)']);
});

test('Korean verbs made from nouns, and words made of two, are taken apart', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts'), { rules } = await load('/src/lib/languages/server.ts');
	await importPack('wiktionary-korean', [{ format: 'wiktionary', path: dictFile('ko4.gz', [entry('공연', 'noun', ['performance']), entry('하다', 'verb', ['to do'], ['했어요']), entry('되다', 'verb', ['to become']), entry('기록', 'noun', ['record']), entry('공항', 'noun', ['airport']), entry('버스', 'noun', ['bus']), entry('물질', 'noun', ['matter']), entry('적', 'noun', ['enemy'])].map((r) => JSON.stringify(r)).join('\n')) }]);
	const parts = async (word) => ((await look('Korean', word)).parts ?? []).map((p) => `${p.word}: ${p.translation}`);
	assert.deepEqual(await parts('공연하다'), ['공연: performance', '하다: to do']);
	assert.deepEqual(await parts('공연했어요'), ['공연: performance', '하다: to do']);
	assert.deepEqual(await parts('기록되다'), ['기록: record', '되다: to become']);
	assert.deepEqual(await parts('공항버스'), ['공항: airport', '버스: bus']);
	assert.deepEqual(await parts('물질적'), ['물질: matter', '-적: -ic, -al: having to do with it'], 'and not an enemy');
	assert.deepEqual(await rules('Korean').parts('가나다라', []), []);
});

test('Korean words that share their spelling start with the one people look for', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	await importPack('wiktionary-korean', [{ format: 'wiktionary', path: dictFile('ko5.gz', [entry('취소', 'noun', ['bromine (Br)']), entry('취소', 'noun', ['cancellation']), entry('분', 'noun', ['unit of length', '(time) minute']), entry('별로', 'adv', ['very (in a negative context)']), entry('현', 'noun', ['string on a bow']), entry('물', 'noun', ['water'])].map((r) => JSON.stringify(r)).join('\n')) }]);
	const meanings = async (word) => { const d = await look('Korean', word); return [...d.meaning.split('\n').map((m) => m.replace(/^\d+\. /, '')), ...d.others.map((o) => o.translation)]; };
	assert.deepEqual(await meanings('취소'), ['cancellation', 'bromine (Br)']);
	assert.deepEqual(await meanings('분'), ['(time) minute', 'unit of length']);
	assert.equal((await meanings('별로'))[0], 'not very; not particularly (with a negative: 별로 안 좋아요)');
	assert.deepEqual([await meanings('현'), await meanings('물')], [['string on a bow'], ['water']], 'nothing changes without the right entry');
});
