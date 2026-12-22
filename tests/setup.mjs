// Loads the app's server code with throwaway databases and a tiny dictionary.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const dir = mkdtempSync(join(tmpdir(), 'kotoba-test-'));
process.env.DB_PATH = join(dir, 'kotoba.db');
process.env.DICT_DB_PATH = join(dir, 'dictionaries.db');

const { createServer } = await import('vite');
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error',
	optimizeDeps: { noDiscovery: true }, cacheDir: join(dir, 'vite')
});
export const load = (path) => vite.ssrLoadModule(path);

const entry = (id, kanji, kana, pos, glosses, { common = true, examples = [], misc = [] } = {}) => JSON.stringify({
	id: String(id),
	kanji: kanji.map((text) => ({ common, text, tags: [] })),
	kana: kana.map((text) => ({ common, text, tags: [], appliesToKanji: ['*'] })),
	sense: glosses.map((g, i) => ({
		partOfSpeech: [pos], misc, gloss: g.split('; ').map((text) => ({ text })),
		examples: i ? [] : examples.map(([jpn, eng]) => ({ sentences: [{ lang: 'jpn', text: jpn }, { lang: 'eng', text: eng }] }))
	}))
});
const words = [
	entry(1, ['食べる'], ['たべる'], 'v1', ['to eat'], { examples: [['昼食を食べた。', 'I ate lunch.']] }),
	entry(2, ['昼食'], ['ちゅうしょく'], 'n', ['lunch']),
	entry(3, ['図書館'], ['としょかん'], 'n', ['library']),
	entry(4, ['不審'], ['ふしん'], 'n', ['doubt; suspicion']),
	entry(5, ['不審者'], ['ふしんしゃ'], 'n', ['suspicious person'], { common: false }),
	entry(6, ['猫'], ['ねこ'], 'n', ['cat (esp. the domestic (tame) cat)']),
	entry(7, ['上手'], ['じょうず'], 'adj-na', ['skillful; good (at)']),
	entry(8, ['上手'], ['うわて'], 'n', ['upper part'], { common: false }),
	entry(9, ['気をつける'], ['きをつける'], 'exp', ['to be careful']),
	entry(10, ['気'], ['き'], 'n', ['spirit; mind']),
	entry(11, ['行く'], ['いく'], 'v5k-s', ['to go'])
];
const kanji = [['食', 2, 'eat'], ['不', 4, 'negative'], ['審', 8, 'hearing'], ['者', 3, 'person'], ['猫', 8, 'cat']]
	.map(([literal, grade, m]) => JSON.stringify({ literal, misc: { grade }, readingMeaning: { groups: [{ readings: [{ type: 'ja_on', value: 'テスト' }], meanings: [{ lang: 'en', value: m }] }] } }));

export function dictFile(name, text) {
	const path = join(dir, name);
	writeFileSync(path, gzipSync(text));
	return path;
}
const asArray = (rows) => `{\n"words": [\n${rows.join(',\n')}]\n}`;

export async function installJapanese() {
	const d = await load('/src/lib/server/dictionaries.ts');
	await d.importPack('jmdict', [
		{ format: 'jmdict', path: dictFile('jm.gz', asArray(words)) },
		{ format: 'kanjidic', path: dictFile('kd.gz', asArray(kanji)) }
	]);
	return d;
}

export async function openDatabase() {
	const m = await load('/src/lib/server/db.ts');
	await m.initializeDB(m.getDB());
	return m.getDB();
}

// Calls a route handler the way SvelteKit does
export async function call(route, method, { body, query = {}, params = {} } = {}) {
	const handlers = await load(`/src/routes/api/${route}/+server.ts`);
	const url = new URL('http://localhost/api/' + route);
	for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
	const request = new Request(url, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
	try {
		const res = await handlers[method]({ url, params, request });
		const text = await res.text();
		return { status: res.status, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
	} catch (e) {
		if (e?.status && e?.body) return { status: e.status, body: e.body };
		throw e;
	}
}

export async function cleanup() {
	await vite.close();
	try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may still hold the database files */ }
	setTimeout(() => process.exit(), 50).unref();
}
