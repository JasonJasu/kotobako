// Loads the app's server code with throwaway databases and a tiny dictionary.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';

export const dir = mkdtempSync(join(tmpdir(), 'kotobako-test-'));
process.env.DB_PATH = process.env.TEST_DB_PATH ?? join(dir, 'kotobako.db');
process.env.DICT_DB_PATH = join(dir, 'dictionaries.db');

const { createServer } = await import('vite');
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error',
	optimizeDeps: { noDiscovery: true }, cacheDir: join(dir, 'vite')
});
export const load = (path) => vite.ssrLoadModule(path);

const entry = (id, kanji, kana, pos, glosses, { common = true, examples = [], misc = [], antonym = [], related = [] } = {}) => JSON.stringify({
	id: String(id),
	kanji: kanji.map((text) => ({ common, text, tags: [] })),
	kana: kana.map((text) => ({ common, text, tags: [], appliesToKanji: ['*'] })),
	sense: glosses.map((g, i) => ({
		partOfSpeech: [pos].flat(), misc, gloss: g.split('; ').map((text) => ({ text })),
		antonym: i ? [] : antonym, related: i ? [] : related,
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
	entry(11, ['行く'], ['いく'], 'v5k-s', ['to go']),
	entry(12, ['勉強'], ['べんきょう'], ['n', 'vs'], ['study']),
	entry(13, ['説明'], ['せつめい'], 'n', ['explanation']),
	entry(14, ['説明し'], ['せつめいし'], 'n', ['made-up entry that must not win']),
	entry(15, ['怠い'], ['だるい'], 'adj-i', ['sluggish']),
	entry(16, ['断固'], ['だんこ'], 'adj-t', ['firm']),
	entry(17, ['得る'], ['うる'], ['v2a-s', 'suf'], ['to be able to']),
	entry(18, ['得る'], ['える'], 'v1', ['to get']),
	entry(19, ['重んずる'], ['おもんずる'], 'vz', ['to respect']),
	entry(20, ['為る'], ['する'], 'vs-i', ['to do']),
	entry(21, ['お手洗い'], ['おてあらい'], 'n', ['toilet']),
	entry(22, ['私'], ['あたし'], 'pn', ['I'], { misc: ['uk'], examples: [['私よ。', "It's me."]] }),
	entry(23, ['私'], ['わたし'], 'pn', ['I; me']),
	entry(24, ['抱く'], ['いだく'], 'v5k', ['to embrace']),
	entry(25, ['抱く'], ['だく'], 'v5k', ['to hold in one\'s arms']),
	entry(26, ['辛い'], ['からい'], 'adj-i', ['spicy; hot']),
	entry(27, ['辛い'], ['つらい'], 'adj-i', ['painful; bitter']),
	entry(28, ['日本'], ['にほん', 'にっぽん'], 'n', ['Japan']),
	entry(29, ['故郷'], ['こきょう'], 'n', ['hometown; birthplace']),
	entry(30, ['故郷'], ['ふるさと'], 'n', ['birthplace; hometown']),
	entry(31, ['痛い'], ['いたい'], 'adj-i', ['sore', 'painful']),
	entry(32, ['甘い'], ['あまい'], 'adj-i', ['sweet'], { antonym: [['辛い', 'からい・1', 1]], related: [['猫', 1], ['存在しない']] }),
	entry(33, ['苦痛'], ['くつう'], 'n', ['painful feeling'], { common: false }),
	entry(34, ['下手'], ['へた'], 'adj-na', ['unskillful'])
];
const kanji = [['食', 2, 'eat'], ['不', 4, 'negative'], ['審', 8, 'hearing'], ['者', 3, 'person'], ['猫', 8, 'cat']]
	.map(([literal, grade, m]) => JSON.stringify({ literal, misc: { grade, strokeCounts: [9] }, readingMeaning: { groups: [{ readings: [{ type: 'ja_on', value: 'テスト' }], meanings: [{ lang: 'en', value: m }] }] } }));

export function dictFile(name, text) {
	const path = join(dir, name);
	writeFileSync(path, gzipSync(text));
	return path;
}
const asArray = (rows) => `{\n"words": [\n${rows.join(',\n')}]\n}`;

export async function installJapanese() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const jlpt = join(dir, 'n5.csv');
	writeFileSync(jlpt, 'jmdict_seq,kana,kanji,waller_definition\n1,たべる,食べる,to eat\n6,ねこ,猫,cat\n5,ふしんしゃ,不審者,"suspicious, odd person"\n');
	await d.importPack('jmdict', [
		{ format: 'jlpt', path: jlpt, level: 5 },
		{ format: 'jmdict', path: dictFile('jm.gz', asArray(words)) },
		{ format: 'kanjidic', path: dictFile('kd.gz', asArray(kanji)) }
	]);
	return d;
}

export async function installSimilar() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const word = (w, r, senses) => `<LexicalEntry id="x">\n<Lemma writtenForm="${w}" partOfSpeech="a" />\n<Form writtenForm="${r}" script="hira" />\n${senses.map(([s, n]) => `<Sense id="${s}-1" synset="${s}">\n<Count dc:source="T">${n}</Count>\n</Sense>`).join('\n')}\n</LexicalEntry>`;
	const path = join(dir, 'wn.xml');
	writeFileSync(path, [word('辛い', 'つらい', [['hard', 5]]), word('辛い', 'からい', [['hot', 5]]), word('痛い', 'いたい', [['hard', 5], ['ache', 1]]),
		word('苦痛', 'くつう', [['hard', 5]]), word('猫', 'ねこ', [['hard', 5]]), word('知らない', 'しらない', [['hard', 5]]),
		word('断固', 'だんこ', [['good', 5]]), word('怠い', 'だるい', [['bad', 5]]), word('食べる', 'たべる', [['bad', 5]]),
		'<Synset id="good" partOfSpeech="a">\n<SynsetRelation target="bad" relType="antonym" />\n</Synset>'].join('\n'));
	return d.importPack('japanese-wordnet', [{ format: 'wordnet', path }]);
}

export async function installNames() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const name = (id, kanji, kana, type, eng) => JSON.stringify({ id: String(id), kanji: kanji.map((text) => ({ text, tags: [] })), kana: kana.map((text) => ({ text, tags: [], appliesToKanji: ['*'] })), translation: [{ type, related: [], translation: [{ lang: 'eng', text: eng }] }] });
	return d.importPack('jmnedict', [{ format: 'names', path: dictFile('ne.gz', asArray([name(1, ['山田'], ['くまだ'], ['surname'], 'Kumada'), name(2, ['山田'], ['やまだ'], ['place', 'surname'], 'Yamada'),
		name(3, [], ['トヨタ'], ['company'], 'Toyota'), name(4, ['猫'], ['ねこ'], ['fem'], 'Neko'), name(5, ['山多'], ['やまだ'], ['surname'], 'Yamada'), name(6, ['宮崎駿'], ['みやざきはやお'], ['person'], 'Hayao Miyazaki')])) }]);
}

export async function installPitch() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const path = join(dir, 'accents.txt');
	writeFileSync(path, '食べる\tたべる\t2\n猫\tねこ\t1\n図書館\tとしょかん\t2\n上手\tじょうず\t3\n上手\tうわて\t0\nケーキ\t\t(名)1,(副)0\nbroken line\n');
	return d.importPack('pitch-accent', [{ format: 'pitch', path }]);
}

export async function installStrokes() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const svg = [['06d77', 2], ['0732b', 1], ['03042', 3]].map(([id, n]) => `<kanji id="kvg:kanji_${id}">\n<g id="kvg:${id}" kvg:element="x">\n${Array.from({ length: n }, (_, i) => `\t<path id="kvg:${id}-s${i + 1}" kvg:type="a" d="M${i},1c1,1,2,2,3,3"/>`).join('\n')}\n</g>\n</kanji>`).join('\n');
	return d.importPack('kanji-strokes', [
		{ format: 'strokes', path: dictFile('kvg.gz', `<?xml version="1.0"?>\n<kanjivg>\n${svg}\n</kanjivg>`) },
		{ format: 'parts', path: dictFile('krad.gz', '{\n"kanji": {\n"猫": ["犯","艾","田"],\n"食": ["人","良"],\n"審": ["田","釆","宀"]}\n}') }
	]);
}

export async function installFrench() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const words = [['au revoir', 'intj', 'goodbye'], ['revoir', 'verb', 'to see again'], ['maison', 'noun', 'house'], ['chat', 'noun', 'cat'], ['pomme de terre', 'noun', 'potato'], ['pomme', 'noun', 'apple']];
	await d.importPack('wiktionary-french', [{ format: 'wiktionary', path: dictFile('fr.gz', words.map(([word, pos, g]) => JSON.stringify({ word, pos, senses: [{ glosses: [g] }] })).join('\n')) }]);
}

export async function installChinese() {
	const d = await load('/src/lib/server/dictionaries.ts');
	const lines = ['# CC-CEDICT', '好 好 [hao3] /good/', '很 很 [hen3] /very/', '王 王 [Wang2] /surname Wang/', '王 王 [wang2] /king/',
		'學習 学习 [xue2 xi2] /to learn; to study/', '中文 中文 [Zhong1 wen2] /Chinese language/', '我 我 [wo3] /I; me/', '一 一 [yi1] /one/'];
	await d.importPack('cc-cedict', [{ format: 'cedict', path: dictFile('cc.gz', lines.join('\n')) }]);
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
	(await load('/src/lib/server/db.ts')).getDB().close();
	(await (await load('/src/lib/server/dict-db.ts')).getDictDB()).close();
	await vite.close();
	// Windows can't delete open databases, and one used by a transaction is only closed when Node clears its memory
	setFlagsFromString('--expose_gc');
	const clearMemory = runInNewContext('gc');
	let gone = false;
	for (let i = 0; i < 40 && !gone; i++) {
		clearMemory();
		await new Promise((r) => setTimeout(r, 25));
		try { rmSync(dir, { recursive: true, force: true }); gone = true; } catch { /* still open */ }
	}
	if (!gone) console.error('Left behind:', dir);
	setTimeout(() => process.exit(), 50).unref();
}
