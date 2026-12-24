import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { cleanup, dictFile, load, openDatabase } from './setup.mjs';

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
		assert.ok(rules(l).packs.every((p) => p.language === l && p.sources.every((s) => s.format === 'wiktionary' || rules(l).parsers[s.format])));
	}
	assert.deepEqual([language('Klingon'), rules('Klingon').packs], [{}, []]);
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

test('Russian words are found without their stress marks', async () => {
	const rows = [{ word: 'молоко́', pos: 'noun', senses: [{ glosses: ['milk'] }], forms: [{ form: 'молока́', tags: ['genitive'] }, { form: 'moloko', tags: ['romanization'] }] }];
	await (await load('/src/lib/server/dictionaries.ts')).importPack('wiktionary-russian', [{ format: 'wiktionary', path: dictFile('ru.gz', rows.map((r) => JSON.stringify(r)).join('\n')) }]);
	const { lookup } = await load('/src/lib/server/lookup.ts');
	const found = await lookup('молока', 'Russian');
	assert.deepEqual([found.word, found.reading, found.translation], ['молоко', 'moloko', 'milk']);
});
