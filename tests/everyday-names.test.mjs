// Names and everyday meanings that come first, in every language that has a list of them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

const LANGS = ['French', 'Spanish', 'German', 'Russian', 'Ukrainian', 'Indonesian'];
let db;
const look = async (word, lang) => (await call('dictionary', 'GET', { query: { word, lang } })).body;
const words = async (lang, typed) => Object.fromEntries(await Promise.all(typed.map(async (w) => [w, (await look(w, lang)).word])));
const entry = (word, pos, ...glosses) => JSON.stringify({ word, pos, senses: glosses.map((gloss) => ({ glosses: [gloss] })) });
const formOf = (word, base) => JSON.stringify({ word, pos: 'verb', senses: [{ glosses: [`form of ${base}`], form_of: [{ word: base }] }] });

before(async () => {
	db = await openDatabase();
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	const add = (lang, rows) => importPack(`wiktionary-${lang}`, [{ format: 'wiktionary', path: dictFile(`${lang}-names.gz`, rows.join('\n')) }]);
	await add('french', [entry('Paris', 'name', 'Paris (the capital and largest city of France)'), entry('pari', 'noun', 'wager, bet'), JSON.stringify({ word: 'paris', pos: 'noun', senses: [{ glosses: ['plural of pari'], form_of: [{ word: 'pari' }] }] }),
		entry('États-Unis', 'name', 'United States'), entry('Pays-Bas', 'name', 'Netherlands'), entry('Allemagne', 'name', 'Germany (a country)'), entry('Mars', 'name', 'Mars'), entry('mars', 'noun', 'March'), entry('Francfort-sur-le-Main', 'name', 'Frankfurt am Main (a city in Germany)'),
		entry('Dupont', 'name', 'a surname'), entry('Nullepart', 'name', 'a hamlet nobody knows'), entry('argent', 'noun', 'silver', 'money, cash'), entry('cave', 'adj', 'pitted'), entry('cave', 'noun', 'a cellar or basement'), entry('sage', 'adj', 'prudent')]);
	await add('spanish', [entry('Roma', 'name', 'Rome'), entry('romo', 'adj', 'blunt'), formOf('roma', 'romo'), entry('Estados Unidos', 'name', 'United States'), entry('Dios', 'name', 'God'), entry('dios', 'noun', 'god'), entry('México', 'name', 'Mexico'), entry('tienda', 'noun', 'tent', 'shop, store')]);
	await add('german', [entry('Polen', 'name', 'Poland'), entry('polen', 'verb', 'to polarize'), entry('Nordsee', 'name', 'North Sea'), entry('Saudi-Arabien', 'name', 'Saudi Arabia'), entry('Enkel', 'noun', 'ankle'), entry('Enkel', 'noun', 'grandchild')]);
	await add('russian', [entry('Германия', 'name', 'Germany'), entry('германий', 'noun', 'germanium'), formOf('германия', 'германий'), entry('Бог', 'name', 'God'), entry('бог', 'noun', 'god'), entry('Санкт-Петербург', 'name', 'Saint Petersburg'), entry('Дар-эс-Салам', 'name', 'Dar es Salaam (a city in Tanzania)'), entry('ручка', 'noun', 'handle, crank', 'pen (writing instrument)')]);
	await add('ukrainian', [entry('Київ', 'name', 'Kyiv'), entry('кий', 'noun', 'stick'), formOf('київ', 'кий'), entry('злий', 'adj', 'bad, evil', 'angry')]);
	await add('indonesian', [entry('Jepang', 'name', 'Japan'), entry('Januari', 'name', 'January'), entry('Minggu', 'name', 'Sunday'), entry('minggu', 'noun', 'week'), entry('Amerika Serikat', 'name', 'United States')]);
});
after(cleanup);

test('a name typed in small letters opens the name, and not a rarer word', async () => {
	assert.deepEqual(await words('French', ['paris', 'Paris', 'pari', "l'allemagne", 'états-unis', 'etats-unis', 'pays-bas', 'francfort-sur-le-main']), { paris: 'Paris', Paris: 'Paris', pari: 'pari', "l'allemagne": 'Allemagne', 'états-unis': 'États-Unis', 'etats-unis': 'États-Unis', 'pays-bas': 'Pays-Bas', 'francfort-sur-le-main': 'Francfort-sur-le-Main' });
	assert.deepEqual(await words('Spanish', ['roma', 'romo', 'estados unidos']), { roma: 'Roma', romo: 'romo', 'estados unidos': 'Estados Unidos' });
	assert.deepEqual(await words('German', ['polen', 'nordsee', 'saudi-arabien']), { polen: 'Polen', nordsee: 'Nordsee', 'saudi-arabien': 'Saudi-Arabien' });
	assert.deepEqual(await words('Russian', ['германия', 'германий', 'санкт-петербург', 'дар-эс-салам']), { германия: 'Германия', германий: 'германий', 'санкт-петербург': 'Санкт-Петербург', 'дар-эс-салам': 'Дар-эс-Салам' });
	assert.deepEqual(await words('Ukrainian', ['київ', 'кий']), { київ: 'Київ', кий: 'кий' });
	assert.deepEqual(await words('Indonesian', ['jepang', 'januari', 'amerika serikat']), { jepang: 'Jepang', januari: 'Januari', 'amerika serikat': 'Amerika Serikat' });
	assert.deepEqual([(await look('Dupont', 'French')).code, (await look('Nullepart', 'French')).code], ['not_found', 'not_found'], 'other names are left out');
});

test('names that are ordinary words too mean those, and are offered beside them', async () => {
	for (const [lang, small, name] of [['French', 'mars', 'Mars'], ['Spanish', 'dios', 'Dios'], ['Russian', 'бог', 'Бог'], ['Indonesian', 'minggu', 'Minggu']]) {
		const [a, b] = [await look(small, lang), await look(name, lang)];
		assert.deepEqual([a.word, a.alike.map((w) => w.word), b.word], [small, [name], name], lang);
	}
});

test('several words of a list that are one name stay together', async () => {
	const { splitWords } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual([await splitWords('roma estados unidos', 'Spanish'), await splitWords('amerika serikat jepang', 'Indonesian')], [['roma', 'estados unidos'], ['amerika serikat', 'jepang']]);
});

test('the everyday meaning comes first', async () => {
	const first = {}; for (const [w, lang] of [['argent', 'French'], ['cave', 'French'], ['sage', 'French'], ['tienda', 'Spanish'], ['Enkel', 'German'], ['ручка', 'Russian'], ['злий', 'Ukrainian']]) first[w] = (await look(w, lang)).translation;
	assert.deepEqual(first, { argent: 'money; silver', cave: 'cellar', sage: 'wise; well-behaved (of a child)', tienda: 'shop; tent', Enkel: 'grandchild', ручка: 'pen; handle', злий: 'angry; evil' });
	assert.match((await look('argent', 'French')).meaning, /silver/, 'the others stay below it');
});

test('the lists are well formed', async () => {
	const { nameList } = await load('/src/lib/languages/names.ts');
	for (const lang of LANGS) {
		const source = readFileSync(`src/lib/languages/${lang.toLowerCase()}/names.ts`, 'utf8'), [, names, also] = source.match(/`([^`]*)`, "([^"]*)"/), all = [...nameList(names), ...nameList(also)];
		assert.deepEqual([all.filter((n, i) => all.indexOf(n) !== i), all.filter((n) => !/\p{Lu}/u.test(n) || /[|;]/.test(n))], [[], []], lang);
		if (lang === 'Indonesian') continue;
		const lines = readFileSync(`src/lib/languages/${lang.toLowerCase()}/usual.ts`, 'utf8').split('usualMeanings(`\n')[1].split('\n`')[0].split('\n').map((l) => l.split('|')), keys = lines.map(([w]) => w);
		assert.deepEqual([keys.filter((w, i) => keys.indexOf(w) !== i), lines.filter((l) => l.length > 3 || !l[0] || (!l[1] && !l[2]))], [[], []], lang);
	}
});
