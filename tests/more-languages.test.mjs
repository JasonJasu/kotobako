// French, Spanish, Russian and Korean, each with a few words that need its rules
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const entry = (word, pos, glosses, forms = [], examples = []) => ({ word, pos, senses: glosses.map((x, i) => ({ glosses: [x], ...(i === 0 && { examples }) })), forms: forms.map((form) => ({ form, tags: ['x'] })) });
const formOf = (word, pos, gloss, base, forms = []) => ({ word, pos, senses: [{ glosses: [gloss], form_of: [{ word: base }] }], forms: forms.map((form) => ({ form, tags: ['x'] })) });
const WORDS = {
	French: [entry('eau', 'noun', ['water']), entry('être', 'verb', ['to be'], ['suis']), formOf('est', 'verb', 'third-person singular of être', 'être'), entry('est', 'adj', ['east']), entry('école', 'noun', ['school']), entry('été', 'noun', ['summer']),
		entry('donner', 'verb', ['to give'], ['donne']), entry('le', 'article', ['the']), formOf('la', 'article', 'feminine of le: the', 'le'), entry('la', 'pron', ['her, it']), entry('cœur', 'noun', ['heart']), entry('coeur', 'noun', ['nonstandard spelling of cœur']),
		entry('devenir', 'verb', ['to become']), formOf('devenu', 'verb', 'past participle of devenir', 'devenir', ['devenue']), entry('son', 'noun', ['sound']), entry('son', 'det', ['his, her']), entry('côte', 'noun', ['coast']), entry('côté', 'noun', ['side']), entry('cote', 'noun', ['rating']),
		entry('France', 'name', ['France (a country located primarily in Western Europe)']), entry('Dupont', 'name', ['a surname']), { word: 'formeux', pos: 'adj', senses: [{ glosses: ['beautiful'], raw_glosses: ['(archaic) beautiful'] }] }, entry('beau', 'adj', ['handsome'])],
	Spanish: [entry('día', 'noun', ['day']), entry('dia', 'noun', ['misspelling of día']), entry('niño', 'noun', ['child']), entry('bueno', 'adj', ['good'], ['buena']), entry('buena', 'noun', ['inheritance']), entry('haber', 'verb', ['to have']), formOf('hay', 'verb', 'third-person singular of haber', 'haber'),
		formOf('me', 'pron', 'accusative of yo: me', 'yo'), entry('yo', 'pron', ['I']), entry('te', 'noun', ['The name of the Latin script letter T/t.']), entry('te', 'pron', ['yourself'])],
	Russian: [entry('го́род', 'noun', ['city'], ['го́роду']), entry('идти́', 'verb', ['to go'], ['идёт']), entry('идет', 'verb', ['alternative spelling of идёт (idjót)']), entry('чёрный', 'adj', ['black']), entry('и', 'noun', ['The name of the Cyrillic script letter И.']), entry('и', 'conj', ['and'], [], [{ text: 'Он идёт в го́род.', english: 'He is going to the city.' }]),
		entry('здравствуйте', 'intj', ['hello']), entry('он', 'pron', ['he'], Array.from({ length: 95 }, (_, i) => (i ? `x${i}` : 'мне'))), entry('я', 'pron', ['I']), formOf('мне', 'pron', 'dative of я (ja)', 'я')],
	Korean: [entry('집', 'noun', ['house']), entry('학교', 'noun', ['school']), entry('사람', 'noun', ['person']), entry('물', 'noun', ['water']), entry('묻다', 'verb', ['to ask'], ['물을']), entry('먹다', 'verb', ['to eat'], ['먹는', '먹었다']), entry('먹', 'noun', ['ink stick']), entry('나', 'pron', ['I']), entry('나는', 'pron', ['topic-marked form of 나 (na): see -은 (-eun)']),
		entry('나다', 'verb', ['to be born'], ['나는']), entry('있다', 'adj', ['to be'], ['있었다']), entry('좋다', 'adj', ['to be good'], ['좋아요']), entry('좋아요', 'noun', ['(social media) like']), entry('가다', 'verb', ['to go'], ['간다']), entry('갈다', 'verb', ['to grind', 'to change', 'to plow'], ['간다']), entry('보다', 'verb', ['to see']), entry('이야기', 'noun', ['story']), entry('얘기', 'noun', ['contraction of 이야기 (iyagi): story']), entry('난', 'syllable', ['亂: revolt'])]
};
before(async () => {
	await openDatabase();
	const d = await load('/src/lib/server/dictionaries.ts');
	for (const [l, rows] of Object.entries(WORDS)) await d.importPack(`wiktionary-${l.toLowerCase()}`, [{ format: 'wiktionary', path: dictFile(`${l}.gz`, rows.map((r) => JSON.stringify(r)).join('\n')) }]);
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

test('Korean: endings of nouns and verbs', async () => {
	await leadsTo('Korean', { 집에: '집', 학교에서: '학교', 학교가: '학교', 사람들에게는: '사람', 물을: '물', 먹는: '먹다', 나는: '나', 내가: '나', 난: '나', 있었던: '있다', 있지만: '있다', 보았다: '보다', 좋아요: '좋다', 간다: '가다', 얘기를: '이야기' });
	assert.ok((await look('Korean', '학교이')).error, '이 follows a consonant');
	const { makeCloze } = await load('/src/lib/server/cloze.ts');
	assert.deepEqual(await makeCloze({ word: '집', reading: 'jip', language: 'Korean', examples: ['저는 집에 가요.\nI go home.'] }), { before: '저는 ', after: '에 가요.', en: 'I go home.', answers: ['집', 'jip'] });
});
