// Finds the dictionary words used in a piece of text.
import { segmentChinese } from "./chinese";
import { joinVerbs } from "./german";
import { difficulty, findBaseForm, findEntries, type Entry } from "./lookup";
import { findNames } from "./names";
import { analyzeJapanese, isEnding, type JapaneseToken } from "./reading";
import { toHiragana } from "#lib/romaji.ts";

export interface ArticleWord {
  entry_id: number;
  word: string;
  reading: string | null;
  translation: string;
  difficulty_hint: string;
  jlpt: number | null;
  count: number;
  sentence: string | null; // where it was found, if short enough for a card
}

const MAX_SENTENCE = 100;
const MAX_COMPOUND = 5; // tokens
const LOCALES: Record<string, string> = { Japanese: "ja", Chinese: "zh", Korean: "ko", Indonesian: "id", German: "de", French: "fr", Spanish: "es", Russian: "ru", English: "en" };

export async function extractWords(text: string, lang: string): Promise<ArticleWord[]> {
  const locale = LOCALES[lang] ?? "en";
  const sentences = [...new Intl.Segmenter(locale, { granularity: "sentence" }).segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  const hits = lang === "Japanese" ? await japaneseWords(sentences) : await otherWords(sentences, lang, locale);

  const found = new Map<number, ArticleWord>();
  for (const { entry, word, sentence } of hits) {
    const usable = sentence.length <= MAX_SENTENCE ? sentence : null;
    const seen = found.get(entry.id);
    if (seen) {
      seen.count++;
      seen.sentence ??= usable;
      continue;
    }
    found.set(entry.id, {
      entry_id: entry.id,
      word,
      reading: entry.reading,
      translation: JSON.parse(entry.senses)[0],
      jlpt: entry.jlpt,
      difficulty_hint: await difficulty(word, lang, !!entry.common, entry.jlpt),
      count: 1,
      sentence: usable,
    });
  }
  return [...found.values()];
}

export interface WordPart { word: string; entry_id?: number; reading?: string | null; translation?: string; common?: boolean; name?: boolean }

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

type Hit = { entry: Entry; word: string; sentence: string };

// ── Japanese ────────────────────────────────────────────────────────────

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

async function japaneseWords(sentences: string[]): Promise<Hit[]> {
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

// ── Other languages ─────────────────────────────────────────────────────

async function otherWords(sentences: string[], lang: string, locale: string): Promise<Hit[]> {
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
  const split = lang === "Chinese" ? await segmentChinese(sentences)
    : sentences.map((s) => [...segmenter.segment(s)].filter((x) => x.isWordLike && /\p{L}/u.test(x.segment)).map((x) => ({ text: x.segment, index: x.index })));
  const tokens: { sentence: string; token: string; verb?: string }[] = [];
  for (const [i, sentence] of sentences.entries()) {
    const words = split[i].map((w) => (typeof w === "string" ? { text: w, index: 0 } : w));
    for (const { text, verb } of lang === "German" ? await joinVerbs(sentence, words) : words.map((w) => ({ text: w.text, verb: undefined }))) tokens.push({ sentence, token: text, verb });
  }
  const bases = new Map<string, string | null>();
  for (const { token, verb } of tokens) if (!verb && !bases.has(token)) bases.set(token, await findBaseForm(token, lang));
  const entries = await findEntries([...bases.values(), ...tokens.map((t) => t.verb)].filter((b) => b != null), lang);
  return tokens.flatMap(({ sentence, token, verb }) => {
    const word = verb ?? bases.get(token);
    return word ? [{ entry: entries.get(word)![0], word, sentence }] : [];
  });
}
