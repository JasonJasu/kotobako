// Accurate Japanese reading using kuroshiro + kuromoji.
// Uses createRequire to bypass Vite's ESM transform of CJS modules.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

let kuroshiroInstance: any = null;
let initPromise: Promise<any> | null = null;

async function getKuroshiro() {
	if (kuroshiroInstance) return kuroshiroInstance;
	if (initPromise) return initPromise;
	initPromise = (async () => {
		const KuroshiroMod = require('kuroshiro');
		const Kuroshiro = KuroshiroMod.default ?? KuroshiroMod;
		const KuromojiAnalyzer = require('kuroshiro-analyzer-kuromoji');
		const k = new Kuroshiro();
		await k.init(new KuromojiAnalyzer());
		kuroshiroInstance = k;
		return k;
	})();
	return initPromise;
}

export async function getJapaneseReading(word: string): Promise<string | null> {
	if (!/[\u4E00-\u9FFF\u30A0-\u30FF]/.test(word)) return word;
	try {
		const k = await getKuroshiro();
		const result: string = await k.convert(word, { to: 'hiragana', mode: 'normal' });
		if (result && /[\u3040-\u309F]/.test(result)) return result;
		return null;
	} catch (e) {
		console.error('[reading] kuroshiro error:', e);
		return null;
	}
}

export interface JapaneseToken {
	surface_form: string;
	basic_form: string;
	pos: string;
	pos_detail_1: string;
	reading?: string;
	conjugated_type?: string;
}

// Split Japanese text into words with their dictionary forms
export async function analyzeJapanese(text: string): Promise<JapaneseToken[]> {
	return (await getKuroshiro())._analyzer.parse(text);
}

// Verb and adjective endings, which belong to the word before them: 食べ+た, 食べ+て+いる
export const isEnding = (t: JapaneseToken) =>
	t.pos === '助動詞' || (t.pos === '動詞' && ['接尾', '非自立'].includes(t.pos_detail_1)) || (t.pos_detail_1 === '接続助詞' && ['て', 'で', 'ば'].includes(t.surface_form));
