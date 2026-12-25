import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, dictFile, load, openDatabase } from './setup.mjs';

let deck, db;
const look = async (word, entry) => (await call('dictionary', 'GET', { query: { word, lang: 'English', ...(entry && { entry }) } })).body;
before(async () => {
	db = await openDatabase();
	await db.execute("INSERT INTO decks (id,name,language) VALUES ('en','English','English')");
	deck = 'en';
	const entry = (word, pos, glosses, forms = []) => ({ word, pos, senses: glosses.map((g) => ({ glosses: [g] })), forms: forms.map((form) => ({ form, tags: ['x'] })) });
	const formOf = (word, base) => ({ word, pos: 'verb', senses: [{ glosses: [`form of ${base}`], form_of: [{ word: base }] }] });
	const rows = [entry('go', 'verb', ['to move', 'to leave'], ['went', 'going']), formOf('went', 'go'), formOf('went', 'wend'), formOf('went', 'wend'), entry('wend', 'verb', ['to turn']), entry('went', 'noun', ['a path']),
		entry('build', 'verb', ['to make'], ['building']), formOf('building', 'build'), entry('building', 'noun', ['a house or tower']),
		entry('three', 'other', ['3'], ['free']), formOf('free', 'three'), entry('free', 'adj', ['not in prison']),
		entry('walk', 'verb', ['to go on foot'], ['walked']), formOf('walked', 'walk'),
		entry('march', 'noun', ['a way of walking']), entry('March', 'name', ['The third month of the Gregorian calendar.']), entry('Ukraine', 'name', ['A country in Eastern Europe.']), entry('Smith', 'name', ['An English surname.']), entry('Walk', 'noun', ['Alternative letter-case form of walk.']),
		entry('United States of America', 'name', ['A country in North America.']),
		{ word: 'tanha', pos: 'noun', senses: [
			{ glosses: ['Cravings; desires.'], raw_glosses: ['(uncountable, Buddhism) Cravings; desires.'] },
			{ glosses: ['A thing.', 'A part (small).'], raw_glosses: ['(slang) A thing.', '(transitive, UK, of a person (or animal)) A part (small).'] },
			{ glosses: ['Plain.'], raw_glosses: ['(countable) Plain.'] }, { glosses: ['To rid.'], raw_glosses: ['(slang) To rid. [with from]'] }] }];
	const d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('wiktionary-english', [{ format: 'wiktionary', path: dictFile('en.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
});
after(cleanup);

test('a form leads to the word it comes from, and its own entry stays reachable', async () => {
	for (const word of ['went', 'Went']) {
		const d = await look(word);
		assert.deepEqual([d.word, d.originalWord], ['go', word]);
		const own = await look('went', d.own_entry);
		assert.deepEqual([own.word, own.meaning, own.form_of], ['went', 'a path', ['go']]);
	}
	const walked = await look('walked');
	assert.deepEqual([walked.word, walked.own_entry], ['walk', undefined]);
});

test('a form with an everyday meaning of its own keeps it', async () => {
	const d = await look('building');
	assert.deepEqual([d.word, d.form_of], ['building', ['build']]);
	assert.deepEqual([(await look('free')).word, (await look('free')).form_of], ['free', []], 'not three');
	assert.deepEqual([(await look('go')).word, (await look('go')).originalWord], ['go', undefined]);
});

test('either can be saved as a card', async () => {
	const { own_entry } = await look('went');
	assert.equal((await call('dictionary', 'POST', { body: { word: 'went', deck_id: deck } })).body.word, 'go');
	assert.equal((await call('dictionary', 'POST', { body: { word: 'went', deck_id: deck, entry: own_entry } })).body.word, 'went');
});

test('meanings say when a word is used, but not its grammar', async () => {
	assert.deepEqual((await look('tanha')).meaning.split('\n'), ['1. (Buddhism) Cravings; desires.', '2. Plain.', '3. To rid.', '4. (slang, UK, of a person (or animal)) A part (small).'], 'slang comes last');
	assert.equal((await look('tanha')).translation, '(Buddhism) Cravings; desires.');
});

test('months and countries are found, also in small letters', async () => {
	for (const [typed, word] of [['Ukraine', 'Ukraine'], ['ukraine', 'Ukraine'], ['united states of america', 'United States of America'], ['march', 'march'], ['March', 'March']]) assert.equal((await look(typed)).word, word);
	assert.deepEqual([(await look('march')).alike.map((w) => w.word), (await look('March')).alike.map((w) => w.word), (await look('ukraine')).alike, (await look('walk')).alike], [['March'], ['march'], [], []]);
	assert.equal((await look('Smith')).code, 'not_found', 'surnames are left out');
});

test('names typed in small letters open the name, and ordinary words stay', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts'), { NAMES, ALSO_WORDS } = await load('/src/lib/languages/english/names.ts');
	const entry = (word, pos, ...glosses) => JSON.stringify({ word, pos, senses: glosses.map((gloss) => ({ glosses: [gloss] })) });
	const place = (word, gloss, n) => JSON.stringify({ word, pos: 'name', senses: [{ glosses: [gloss], translations: Array(n).fill({ word: 'x' }) }] });
	await importPack('wiktionary-english', [{ format: 'wiktionary', path: dictFile('en-names.gz', [
		entry('June', 'noun', 'The sixth month.'), entry('june', 'verb', '(US, slang) To rush.'), entry('February', 'name', 'The short month following January.'), entry('Mr', 'noun', 'Abbreviation of Mister.'), entry('mr', 'noun', 'Abbreviation of millirem.'),
		entry('Christian', 'noun', 'A believer in Christianity.'), entry('christian', 'noun', 'Uncommon spelling of Christian.'), entry('May', 'name', 'The fifth month of the year.'), entry('may', 'verb', 'To be able to.'), entry('German', 'adj', 'Of Germany.'), entry('german', 'adj', '(obsolete) Closely related.'),
		JSON.stringify({ word: 'Germans', pos: 'noun', senses: [{ glosses: ['plural of German'], form_of: [{ word: 'German' }] }] }), entry('Laos', 'name', 'A country in Southeast Asia.'), entry('Lao', 'noun', 'A person from Laos.'), JSON.stringify({ word: 'Laos', pos: 'noun', senses: [{ glosses: ['plural of Lao'], form_of: [{ word: 'Lao' }] }] }),
		entry('DVD', 'noun', 'A disc with a film.'), JSON.stringify({ word: 'DVDs', pos: 'noun', senses: [{ glosses: ['plural of DVD'], form_of: [{ word: 'DVD' }] }] }), entry('T-shirt', 'noun', 'A shirt without buttons.'), entry('t-shirt', 'noun', 'Letter case form of T-shirt.'), entry('Merlot', 'noun', 'A grape.'), entry('merlot', 'noun', 'Alternative letter-case form of Merlot.'), entry('Gem', 'noun', 'A small plane.'), entry('gem', 'noun', 'A precious stone.'),
		entry('Islam', 'name', 'A religion.'), entry('US', 'name', 'Initialism of United States.'), entry('us', 'pron', 'Me and others.'), place('Zanzibar', 'An island off the coast of Tanzania.', 70), place('Tiddly', 'An island in a pond.', 3), place('Hue', 'A city in Vietnam.', 70), entry('hue', 'noun', 'A colour.')
	].join('\n')) }]);
	const found = {}; for (const w of ['june', 'february', 'mr', 'christian', 'may', 'May', 'german', 'germans', 'laos', 'Laos', 'dvd', 'dvds', 't-shirt', 'merlot', 'gem', 'islam', 'us', 'zanzibar', 'hue']) found[w] = (await look(w)).word;
	assert.deepEqual(found, { june: 'June', february: 'February', mr: 'Mr', christian: 'Christian', may: 'may', May: 'May', german: 'German', germans: 'German', laos: 'Laos', Laos: 'Laos', dvd: 'DVD', dvds: 'DVD', 't-shirt': 'T-shirt', merlot: 'Merlot', gem: 'gem', islam: 'Islam', us: 'us', zanzibar: 'Zanzibar', hue: 'hue' });
	const june = await look('june'), other = (w) => w.alike.map((x) => x.word);
	assert.deepEqual([other(june), june.own_entry, other(await look('christian')), other(await look('us'))], [['june'], undefined, [], ['US']], 'the other word is offered once, and not if it only points back');
	assert.equal((await look('june', june.alike[0].entry_id)).translation, '(US, slang) To rush.');
	assert.equal((await look('tiddly')).code, 'not_found', 'little known places are left out');
	assert.deepEqual([...NAMES].filter((name) => ALSO_WORDS.has(name) || !/\p{Lu}/u.test(name) || name !== name.trim()), []);
	const { extractWords } = await load('/src/lib/server/article.ts');
	assert.deepEqual((await extractWords('He met mr Smith in june. May we go?', 'English')).map((w) => w.word).filter((w) => /^(?:mr|june)$/i.test(w)), ['Mr', 'June']);
});

test('the right part of speech comes first, with its usual meaning', async () => {
	const { importPack } = await load('/src/lib/server/dictionaries.ts'), { MEANINGS } = await load('/src/lib/languages/english/meanings.ts'), { SMALL } = await load('/src/lib/languages/english/usual.ts');
	const entry = (word, pos, ...glosses) => JSON.stringify({ word, pos, senses: glosses.map((gloss) => ({ glosses: [gloss] })) });
	await importPack('wiktionary-english', [{ format: 'wiktionary', path: dictFile('en-usual.gz', [entry('duck', 'verb', 'To quickly lower the head.'), entry('duck', 'noun', 'An aquatic bird of the family Anatidae.'), entry('train', 'noun', 'The elongated back portion of a dress.', 'Connected vehicles.')].join('\n')) }]);
	const duck = await look('duck'), train = await look('train');
	assert.deepEqual([duck.word_class, duck.translation, duck.others.map((o) => o.translation)], ['noun', MEANINGS.get('duck').meaning, ['To quickly lower the head.']]);
	assert.deepEqual(train.meaning.split('\n').length, 3, 'the meanings of the dictionary stay');
	const kinds = new Set([...MEANINGS.values()].map((m) => m.start));
	assert.deepEqual([[...MEANINGS.keys()].filter((w) => SMALL.has(w)), [...kinds].filter((k) => k && !/^@(?:noun|verb|adjective|adverb|expression|other)$/.test(k) && !k.startsWith('(')), [...MEANINGS.values()].filter((m) => !m.meaning)], [[], [], []]);
});

test('everyday words and meanings come before rare ones', async () => {
	const entry = (word, pos, ...glosses) => JSON.stringify({ word, pos, senses: glosses.map((g) => ({ glosses: [g.replace(/^\([^)]*\) /, '')], raw_glosses: [g] })) });
	const { importPack } = await load('/src/lib/server/dictionaries.ts');
	await importPack('wiktionary-english', [{ format: 'wiktionary', path: dictFile('en2.gz', [
		entry('apple', 'noun', 'The fruit of the tree Malus.', 'The wood of the apple tree.', 'A ball.'), entry('Apple', 'noun', 'A computer produced by the company Apple Inc.'), entry('friend', 'noun', 'A person whose company one enjoys.', 'A helper.', 'A supporter.'),
		entry('Friend', 'noun', 'A Quaker.'), entry('we', 'pron', 'Excluding the person(s) being addressed.'), entry('We', 'pron', 'Honorific alternative letter-case form of we.'), entry('turkey', 'noun', 'A bird.', 'The meat of it.', 'A failure.'),
		JSON.stringify({ word: 'Turkey', pos: 'name', senses: [{ glosses: ['A country located in Eastern Thrace.'] }] }), entry('vegetable', 'noun', '(archaic) Any plant.', 'A plant raised for food.'), entry('listen', 'verb', '(intransitive except in archaic usage) To use one\'s hearing.', 'To obey.'),
		entry('robot', 'noun', '(now historical) A system of serfdom.'), entry('robot', 'noun', 'A machine built to do a task.'), entry('for', 'conj', '(formal, literary) Because.'), entry('for', 'prep', 'Towards; in the direction of.')
	].join('\n')) }]);
	const found = {}; for (const w of ['Apple', 'Friend', 'We', 'Turkey', 'apple']) found[w] = (await look(w)).word;
	assert.deepEqual(found, { Apple: 'apple', Friend: 'friend', We: 'we', Turkey: 'Turkey', apple: 'apple' });
	const first = {}; for (const w of ['vegetable', 'listen', 'robot', 'for', 'we']) first[w] = (await look(w)).translation;
	assert.deepEqual(first, { vegetable: 'A plant raised for food.', listen: "(intransitive except in archaic usage) To use one's hearing.", robot: 'A machine built to do a task.', for: 'meant for someone or something; because of; during: a gift for you, for two hours', we: 'I and one or more other people' });
	const { extractWords } = await load('/src/lib/server/article.ts');
	assert.deepEqual((await extractWords('We like it. Friend, listen.', 'English')).map((w) => w.word), ['we', 'friend', 'listen']);
	await db.execute({ sql: 'INSERT INTO decks (id,name,language) VALUES (?,?,?)', args: ['caps', 'Caps', 'English'] });
	assert.equal((await call('dictionary', 'POST', { body: { word: 'Apple', deck_id: 'caps' } })).body.word, 'apple');
});

test('names of well-known places are kept', async () => {
	const { rules } = await load('/src/lib/languages/server.ts');
	const keeps = (translations, ...glosses) => rules('English').wiktionary.keepsName({ pos: 'name', senses: glosses.map((g) => ({ glosses: [g] })), translations: Array(translations).fill({}) });
	assert.ok(keeps(3, 'A country in East Asia.') && keeps(0, 'A supercontinent consisting of two continents.', 'A country in North America.') && keeps(200, 'A cultural region in East Asia.', 'A large country in East Asia.') && keeps(90, 'A state of the United States.') && keeps(150, 'A major Semitic language.'));
	assert.ok(!keeps(3, 'A town in Kagoshima Prefecture.') && !keeps(3, 'A city in Texas.') && !keeps(100, 'An English surname originating as an occupation.', 'A city in Australia.') && !keeps(0));
	const { arrange } = await load('/src/lib/languages/english/usual.ts');
	const senses = (...list) => JSON.parse(arrange('Australia', [{ id: 1, senses: JSON.stringify(list) }])[0].senses);
	assert.deepEqual(senses('An island of Oceania.', 'A country consisting of a main island.', 'A continent.'), ['A country consisting of a main island.', 'An island of Oceania.', 'A continent.']);
	assert.deepEqual(senses('A country in Asia.', 'A bird.'), ['A country in Asia.', 'A bird.']);
	assert.ok(!keeps(3, 'A surname.', 'A country in Asia.') && !rules('English').wiktionary.keepsName({ word: 'Saga', pos: 'name', senses: [{ glosses: ['A prefecture of Japan.'] }, { glosses: ['The capital city of Saga.'] }] }));
});
