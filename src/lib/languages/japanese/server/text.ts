// Finding the dictionary words in Japanese text, which has no spaces between them.
import { findEntries, type Entry, type Hit, type WordPart } from "#lib/server/entries.ts";
import { toHiragana } from "../romaji";
import { findNames } from "./names";
import { analyzeJapanese, isEnding, type JapaneseToken } from "./reading";

const MAX_COMPOUND = 5; // tokens
const base = (t: JapaneseToken) => (t.basic_form && t.basic_form !== "*" ? t.basic_form : t.surface_form);

function isContent(t: JapaneseToken) {
  if (["名詞", "動詞", "形容詞"].includes(t.pos)) return !["非自立", "接尾", "代名詞", "数"].includes(t.pos_detail_1);
  return ["副詞", "接頭詞"].includes(t.pos);
}
// How a word is read here, which is only certain for uninflected words
const nounReading = (part: JapaneseToken[]) => (part.every((t) => t.pos === "名詞" && t.reading) ? toHiragana(part.map((t) => t.reading).join("")) : null);
// 上手: prefer the entry that is read the way it is read here
const bestEntry = (options: Entry[], reading: string | null) => options.find((o) => o.reading && toHiragana(o.reading) === reading) ?? options[0];

// Tokens that may continue a compound: 図書+館, 可能+性, 食べ+始める
function canJoin(t: JapaneseToken) {
  if (t.pos === "名詞") return !["非自立", "代名詞", "数"].includes(t.pos_detail_1);
  return ["動詞", "形容詞"].includes(t.pos) && t.pos_detail_1 === "自立";
}

// The words of a sentence as the dictionary lists them, without particles and endings
export async function wordsIn(text: string): Promise<string[]> {
  return (await analyzeJapanese(text)).filter((t) => !["助詞", "助動詞", "記号"].includes(t.pos)).map(base);
}

// The words used in some sentences
export async function findWords(sentences: string[]): Promise<Hit[]> {
  const parsed = [];
  for (const sentence of sentences) parsed.push({ sentence, tokens: await analyzeJapanese(sentence) });

  const compound = (tokens: JapaneseToken[], at: number, n: number) => {
    const part = tokens.slice(at, at + n);
    return part.slice(0, -1).map((t) => t.surface_form).join("") + base(part[n - 1]);
  };
  // Lengths to try from a token, longest first. Set phrases may contain particles: 気+を+つける
  const lengths = (tokens: JapaneseToken[], at: number) => {
    const found = [1];
    let phrase = false;
    for (let n = 2; n <= MAX_COMPOUND && at + n <= tokens.length; n++) {
      const t = tokens[at + n - 1];
      if (t.pos === "助詞" && tokens[at + n - 2].pos !== "助詞") phrase = true;
      else if (!canJoin(t)) break;
      else if (!phrase || ["動詞", "形容詞"].includes(t.pos)) found.unshift(n);
    }
    return found;
  };

  const forms = new Set<string>();
  for (const { tokens } of parsed) tokens.forEach((t, i) => {
    if (isContent(t)) for (const n of lengths(tokens, i)) forms.add(compound(tokens, i, n));
  });
  const entries = await findEntries(forms, "Japanese");

  const hits: Hit[] = [];
  for (const { sentence, tokens } of parsed) {
    for (let i = 0; i < tokens.length; i++) {
      if (!isContent(tokens[i])) continue;
      for (const n of lengths(tokens, i)) {
        const word = compound(tokens, i, n);
        const options = entries.get(word);
        if (!options) continue;
        const part = tokens.slice(i, i + n);
        const entry = bestEntry(options, nounReading(part));
        const isName = part.every((t) => t.pos_detail_1 === "固有名詞") && !entry.common;
        if (word !== "する" && !/^[\u3040-\u30FF]$/.test(word) && !isName) hits.push({ entry, word, sentence });
        // The words inside a phrase are worth learning too: 雨が降る, 雨, 降る
        if (!part.some((t) => t.pos === "助詞")) i += n - 1;
        break;
      }
    }
  }
  return hits;
}

// The words inside Japanese text that isn't one word itself: クリスト教 → クリスト, 教. Parts the dictionary lacks have no entry_id.
export async function wordParts(text: string): Promise<WordPart[]> {
  const tokens = await analyzeJapanese(text);
  const skip = (t: JapaneseToken) => ["助詞", "助動詞", "記号"].includes(t.pos) || (isEnding(t) && !/\p{Script=Han}/u.test(t.surface_form)); // 歩いて行く: 行く counts
  const spellings = (at: number, n: number) => {
    const surface = tokens.slice(at, at + n).map((t) => t.surface_form).join("");
    const inflected = surface.slice(0, surface.length - tokens[at + n - 1].surface_form.length) + base(tokens[at + n - 1]);
    return n > 1 ? [surface, inflected] : [inflected, surface];
  };
  const lengths = (at: number) => {
    let n = 1;
    while (n < MAX_COMPOUND && at + n < tokens.length && !skip(tokens[at + n])) n++;
    return Array.from({ length: n }, (_, i) => n - i);
  };
  const entries = await findEntries(tokens.flatMap((t, i) => (skip(t) ? [] : lengths(i).flatMap((n) => spellings(i, n)))), "Japanese");

  const parts: WordPart[] = [];
  const add = (word: string, options: Entry[] = [], reading: string | null = null) => {
    if (/^[\u3040-\u30FF]$/.test(word) && options.length) return;
    const entry = bestEntry(options, reading);
    parts.push(entry ? { word, entry_id: entry.id, reading: entry.reading, translation: JSON.parse(entry.senses)[0], common: !!entry.common } : { word });
  };
  for (let i = 0; i < tokens.length; i++) {
    if (skip(tokens[i])) continue;
    const n = lengths(i).find((n) => spellings(i, n).some((s) => entries.has(s)));
    if (n) {
      const word = spellings(i, n).find((s) => entries.has(s))!;
      add(word, entries.get(word), nounReading(tokens.slice(i, i + n)));
      i += n - 1;
    } else if (tokens[i].pos_detail_1 === "固有名詞" && base(tokens[i]) === tokens[i].basic_form) {
      const word = tokens[i].surface_form; // a name, not its kanji
      const [name] = await findNames(word, 1);
      parts.push(name ? { word, reading: name.reading, translation: name.meaning, name: true } : { word });
    } else for (const [word, options] of await cutUnknown(tokens[i].surface_form)) add(word, options);
  }
  const unique = parts.filter((p, i) => parts.findIndex((x) => x.word === p.word) === i);
  return unique.some((p) => (p.entry_id || p.name) && p.word !== text) ? unique.slice(0, 30) : [];
}

// Cuts a run the analyzer doesn't know into as few dictionary words as possible: スマホケース → スマホ, ケース
async function cutUnknown(run: string): Promise<[string, Entry[]?][]> {
  const chars = [...run].slice(0, 40);
  const piece = (from: number, to: number) => chars.slice(from, to).join("");
  const entries = await findEntries(chars.flatMap((_, i) => Array.from({ length: Math.min(12, chars.length - i) }, (_, n) => piece(i, i + n + 1))), "Japanese");
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }];
  for (let to = 1; to <= chars.length; to++) {
    best[to] = { cost: best[to - 1].cost + 4, from: to - 1 };
    for (let from = Math.max(0, to - 12); from < to - 1; from++) {
      const cost = best[from].cost + (to - from === 2 ? 2 : 1);
      if (cost < best[to].cost && entries.has(piece(from, to))) best[to] = { cost, from };
    }
  }
  const out: [string, Entry[]][] = [];
  for (let to = chars.length; to > 0; to = best[to].from) {
    const word = piece(best[to].from, to);
    // Single characters are too short to be sure of, except kanji
    const options = /^[\u3040-\u30FF]$/.test(word) ? undefined : entries.get(word);
    if (!options) return [[run]]; // more likely a typo than a compound: レスタラン isn't レス, タラ, ン
    out.unshift([word, options]);
  }
  return out;
}

// The words worth looking up in example sentences
export async function contentWords(texts: string[]): Promise<string[]> {
  const tokens = (await Promise.all(texts.map(analyzeJapanese))).flat();
  return tokens
    .filter((t) => ["名詞", "動詞", "形容詞", "副詞"].includes(t.pos) && !["非自立", "代名詞", "数", "接尾"].includes(t.pos_detail_1))
    .map((t) => (t.basic_form === "*" ? t.surface_form : t.basic_form))
    .filter((t) => t !== "する");
}

// Where a sentence uses a word, in any of its forms, and how it is read there
export async function findInSentence(text: string, word: string, reading: string | null): Promise<[at: number, surface: string, reading?: string] | null> {
  const tokens = await analyzeJapanese(text);
  let at = 0;
  for (let i = 0; i < tokens.length; at += tokens[i++].surface_form.length) {
    let stem = "";
    for (let n = i; n < tokens.length && stem.length < word.length; n++) {
      const t = tokens[n];
      const inflects = ["動詞", "形容詞"].includes(t.pos);
      if (stem + t.surface_form === word || (reading && reading.length > 1 && toHiragana(stem + t.surface_form) === toHiragana(reading)) || (inflects && [word, reading].includes(stem + base(t)))) {
        let end = n + 1;
        if (inflects) while (end < tokens.length && isEnding(tokens[end])) end++;
        const part = tokens.slice(i, end);
        return [at, part.map((p) => p.surface_form).join(""), toHiragana(part.map((p) => p.reading ?? p.surface_form).join(""))];
      }
      stem += t.surface_form;
    }
  }
  return null;
}
