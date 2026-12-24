// Offline word lookup on top of the installed dictionaries.
import { randomUUID } from "node:crypto";
import { getDB } from "./db";
import { getDictDB, installedLanguages, type Example } from "./dictionaries";
import { analyzeJapanese } from "./reading";
import { romajiToKana, toHiragana, toKatakana } from "#lib/romaji.ts";
import { formMeans } from "./english-forms";
import { capital, fullSpellings, joinVerbs, nearSpellings } from "./german";
import { pointsTo, possibleRoots } from "./indonesian";
import { segmentChinese } from "./chinese";
import { startingEase } from "#lib/srs.ts";

export interface WordData {
  word: string;
  originalWord?: string;
  own_entry?: number; // the form that was looked up is also a word of its own
  form_of?: string[]; // the word shown is also a form of these
  language: string;
  reading: string | null;
  meaning: string;
  translation: string;
  examples: string[]; // "sentence\nEnglish translation"
  words: string[];
  difficulty_hint: string;
  frequency_hint: string;
  word_class: string;
  notes?: string; // the user's own
  entry_id?: number;
  jlpt?: number | null; // 5 (easiest) to 1
  others: { entry_id: number; word: string; reading: string | null; translation: string }[];
}

const KANJI = /[\u4E00-\u9FFF]/g;

export async function hasDictionary(lang: string) {
  return (await installedLanguages()).includes(lang);
}

export async function detectLanguage(word: string, deckLang?: string | null): Promise<string> {
  if (deckLang && deckLang !== "Auto") return deckLang;
  if (/[\u3040-\u30FF]/.test(word)) return "Japanese";
  if (/[\u4E00-\u9FFF]/.test(word)) return "Japanese";
  if (/[\uAC00-\uD7AF]/.test(word)) return "Korean";
  if (/[\u0400-\u04FF]/.test(word)) return "Russian";
  for (const lang of await installedLanguages()) {
    if (["French", "Spanish", "English", "Indonesian", "German"].includes(lang) && (await findBaseForm(word, lang, false))) return lang;
  }
  if (/[ñ¡¿áíóú]/i.test(word)) return "Spanish";
  if (/[äöß]/i.test(word)) return "German";
  return /[^\x00-\x7F]/.test(word) ? "French" : "English";
}

// Japanese typed while a deck in another language is chosen is still looked up as Japanese. Chinese shares the kanji, but not the kana.
export async function typedLanguage(text: string, deckLang: string | null): Promise<string | null> {
  if (!deckLang || deckLang === "Japanese") return deckLang;
  const japanese = /[\u3041-\u30FA]/.test(text) || (deckLang !== "Chinese" && /\p{Script=Han}/u.test(text));
  return japanese && (await hasDictionary("Japanese")) ? "Japanese" : deckLang;
}

async function isForm(form: string, lang: string) {
  const r = await (await getDictDB()).execute({ sql: "SELECT 1 FROM forms WHERE language=? AND form=? LIMIT 1", args: [lang, form] });
  return r.rows.length > 0;
}

export interface Entry { id: number; form: string; word: string; reading: string | null; common: number; jlpt: number | null; word_class: string; senses: string }

// All entries for each spelling, best match first
export async function findEntries(forms: Iterable<string>, lang: string): Promise<Map<string, Entry[]>> {
  const db = await getDictDB();
  const all = [...new Set(forms)];
  const byForm = new Map<string, Entry[]>();
  for (let i = 0; i < all.length; i += 500) {
    const chunk = all.slice(i, i + 500);
    const rows = (await db.execute({
      sql: `SELECT e.id, e.word, e.common, e.jlpt, e.word_class, e.senses, f.form, f.reading FROM forms f JOIN entries e ON e.id=f.entry_id
            WHERE f.language=? AND f.form IN (${chunk.map(() => "?").join(",")}) ORDER BY f.rank, e.id`,
      args: [lang, ...chunk],
    })).rows as unknown as Entry[];
    for (const row of rows) byForm.set(row.form, [...(byForm.get(row.form) ?? []), row]);
  }
  return byForm;
}

// Splits a pasted word list. Where words are separated by spaces, phrases the dictionary has stay whole: au revoir
export async function splitWords(text: string, lang: string): Promise<string[]> {
  if (["Japanese", "Chinese"].includes(lang)) return text.split(/[\s,，、;；]+/).filter(Boolean);
  const out: string[] = [];
  for (const line of text.split(/[\n\r\t,;，；]+/)) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < parts.length;) {
      let n = Math.min(5, parts.length - i);
      for (; n > 1; n--) {
        const phrase = parts.slice(i, i + n).join(" ");
        if ((await isForm(phrase, lang)) || (await isForm(phrase.toLowerCase(), lang))) break;
        if (lang === "German" && (await baseWords(phrase, lang)).length) break; // steht auf
      }
      out.push(parts.slice(i, i + n).join(" "));
      i += n;
    }
  }
  return out;
}

// Dictionary form of a word (潤んだ → 潤む), or null if no installed dictionary has it.
// With `guess`, Indonesian prefixes and endings are taken off when the dictionary doesn't list the form.
export async function findBaseForm(word: string, lang: string, guess = true): Promise<string | null> {
  const lower = word.toLowerCase();
  for (const form of new Set([word, lower])) {
    if (lang === "German") {
      // Tage is far more often days than the rare word with this spelling, and Jungen are boys, not jungen
      const [base] = await baseWords(form, lang);
      if (base && (!(await isForm(form, lang)) ? form !== lower : await outweighs(base, form))) return base;
    }
    if (!(await isForm(form, lang))) continue;
    if (lang !== "English") return form;
    const [base] = await baseWords(form, lang);
    return base && formMeans(form, base) === "base" ? base : form;
  }

  if (lang === "Japanese") {
    // Un-inflect the last word, dropping trailing endings and particles until something matches
    const tokens = await analyzeJapanese(word);
    for (let i = tokens.length - 1; i >= 0; i--) {
      const stem = tokens.slice(0, i).map((t) => t.surface_form).join("");
      const { pos, pos_detail_1, basic_form, surface_form } = tokens[i];
      // 勉強する is listed as 勉強; trying that before the surface keeps 説明しました from finding 説明し
      const isSuru = tokens[i - 1]?.pos === "名詞" && ["する", "できる", "出来る"].includes(basic_form);
      for (const last of isSuru ? [basic_form, "", surface_form] : [basic_form, surface_form]) {
        if (last !== undefined && last !== "*" && (await isForm(stem + last, lang))) return stem + last;
      }
      // Only endings may be dropped: 不審車 must not turn into 不審
      if (isSuru) continue;
      if (!["助詞", "助動詞"].includes(pos) && !(pos === "動詞" && ["非自立", "接尾"].includes(pos_detail_1))) break;
    }
    return null;
  }

  if (lang === "German") {
    // Nouns have a capital, which is often left out. "macht" is still a form of machen first, and "haus" is hardly one of hausen.
    const noun = capital(lower);
    const [verb] = word === lower ? await baseWords(lower, lang) : [];
    if (word !== noun && (await isForm(noun, lang)) && (!verb || (await contentSize(noun, lang)) > (await contentSize(verb, lang)))) return noun;
  }
  for (const form of new Set([word, lower, ...(lang === "German" ? [capital(lower)] : [])])) {
    const [base] = await baseWords(form, lang);
    if (base) return base;
  }
  if (guess && lang === "German") {
    const spellings = fullSpellings(word).flatMap((s) => [...new Set([s, capital(s)])]);
    const known = await findEntries(spellings, lang);
    for (const s of spellings) if (known.has(s)) return s;
    for (const s of spellings) {
      const [base] = await baseWords(s, lang); // Haeuser
      if (base) return base;
    }
  }
  return guess && lang === "Indonesian" ? indonesianRoot(word) : null;
}

// Whether a German form is likelier to be meant as part of `base` than as its own entry
async function outweighs(base: string, form: string): Promise<boolean> {
  if ((base === base.toLowerCase()) !== (form === form.toLowerCase())) return false;
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT e.word_class, f.rank FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language='German' AND f.form=? ORDER BY f.rank, e.id LIMIT 1", args: [form],
  });
  if (rows[0].rank as number < 0 || !["noun", "verb", "adjective"].includes(String(rows[0].word_class))) return false;
  return (await contentSize(base, "German")) >= 4 * (await contentSize(form, "German"));
}

// How much the dictionary says about a word, which is more for common ones
async function contentSize(form: string, lang: string): Promise<number> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT SUM(json_array_length(e.senses) + json_array_length(e.examples)) size FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language=? AND f.form=?", args: [lang, form],
  });
  return Number(rows[0].size ?? 0);
}

// German words that differ from what was typed only in a capital or an umlaut: schon and schön, essen and das Essen
export async function lookAlikes(typed: string, word: string): Promise<FoundWord[]> {
  const swap = (w: string) => (w === w.toLowerCase() ? capital(w) : w.toLowerCase());
  const tries = [...new Set([typed, word].flatMap((w) => [w, swap(w), ...nearSpellings(w), ...nearSpellings(swap(w))]))].filter((w) => w !== word && w !== typed);
  const entries = await findEntries(tries, "German");
  return tries.flatMap((w) => (entries.has(w) ? [entries.get(w)![0]] : [])).filter((e) => !pointsTo(JSON.parse(e.senses)[0])).slice(0, 4)
    .map((e) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] }));
}

async function indonesianRoot(word: string): Promise<string | null> {
  const roots = word.length > 40 ? [] : possibleRoots(word);
  if (!roots.length) return null;
  const known = await findEntries(roots, "Indonesian");
  for (const root of roots) {
    if (known.has(root)) return root;
    const [base] = await baseWords(root, "Indonesian"); // dibukakannya: dibukakan is listed as a form
    if (base) return base;
  }
  return null;
}

// "active of baca" → "active of baca: to read"
async function explain(senses: string[], lang: string): Promise<string[]> {
  return Promise.all(senses.map(async (sense) => {
    let target = pointsTo(sense);
    for (let step = 0; target && step < 3; step++) {
      const base: string | null = (await findEntries([target], lang)).has(target) ? target : (await baseWords(target, lang))[0] ?? null;
      const entries = base ? (await findEntries([base], lang)).get(base)! : [];
      const meanings: string[] = entries.flatMap((e) => JSON.parse(e.senses).slice(0, 1));
      const own = meanings.find((m) => !pointsTo(m));
      if (own) return `${sense.replace(/[.;]$/, "")}: ${own}`;
      target = meanings.map(pointsTo).find((t) => t && t !== target) ?? null;
    }
    return sense;
  }));
}

// The words a form comes from, the one with the most meanings first: went → go, wend.
// CROSS JOIN keeps SQLite from starting with every form in the language, which takes minutes.
async function baseWords(form: string, lang: string): Promise<string[]> {
  const { rows } = await (await getDictDB()).execute({
    sql: `SELECT i.lemma, i.n, SUM(json_array_length(e.senses) + json_array_length(e.examples)) size
          FROM (SELECT lemma, COUNT(*) n FROM inflections WHERE language=? AND form=? AND lemma<>form GROUP BY lemma) i
          CROSS JOIN forms f ON f.language=? AND f.form=i.lemma CROSS JOIN entries e ON e.id=f.entry_id
          GROUP BY i.lemma ORDER BY i.n>1 DESC, size DESC, i.lemma`, // listed once is often dialect or a misspelling
    args: [lang, form, lang],
  });
  if (lang === "German" && rows.length > 1) {
    // führt is from führen before fahren, though fahren has the longer entry
    const shared = (r: (typeof rows)[number]) => {
      const lemma = String(r.lemma).replaceAll("ß", "ss"), typed = form.replaceAll("ß", "ss");
      let n = 0;
      while (n < lemma.length && lemma[n] === typed[n]) n++;
      return n;
    };
    const closer = rows.find((r) => String(r.lemma).replaceAll("ß", "ss") === form) ?? rows.find((r) => Number(r.size) >= 3 && shared(r) >= shared(rows[0]) + 2);
    if (closer) rows.unshift(...rows.splice(rows.indexOf(closer), 1));
  }
  return rows.filter((r, i) => !i || (Number(r.n) > 1 && Number(r.size) >= 10)).map((r) => String(r.lemma));
}

// entryId picks one entry when several share the same spelling
export async function lookup(word: string, lang: string, entryId = 0): Promise<WordData | null> {
  const db = await getDictDB();
  // An entry of the word itself was asked for: "went" as a noun
  const asked = entryId && (await db.execute({ sql: "SELECT 1 FROM forms WHERE language=? AND form=? AND entry_id=?", args: [lang, word, entryId] })).rows.length;
  const base = asked ? word : await findBaseForm(word, lang);
  if (!base) return null;
  const forms: Pick<WordData, "own_entry" | "form_of"> = {};
  if (lang === "English") {
    const lower = word.toLowerCase();
    if (base !== word && base !== lower) {
      const own = (await db.execute({ sql: "SELECT entry_id FROM forms WHERE language=? AND form=? ORDER BY rank, entry_id LIMIT 1", args: [lang, lower] })).rows[0];
      if (own) forms.own_entry = Number(own.entry_id);
    }
    const form = base === word ? word : lower;
    forms.form_of = (await baseWords(form, lang)).filter((b) => b !== base && formMeans(form, b) !== "own").slice(0, 2);
  }
  if (lang === "German") {
    if (base !== word) {
      const own = (await db.execute({ sql: "SELECT entry_id FROM forms WHERE language=? AND form=? ORDER BY rank, entry_id LIMIT 1", args: [lang, word] })).rows[0];
      if (own) forms.own_entry = Number(own.entry_id);
    } else forms.form_of = (await baseWords(word, lang)).filter((b) => b !== "der").slice(0, 2); // weiß: also from wissen
  }
  const rows = (await db.execute({
    sql: `SELECT e.*, f.reading FROM forms f JOIN entries e ON e.id=f.entry_id
          WHERE f.language=? AND f.form=? ORDER BY e.id=? DESC, f.rank, e.id LIMIT 6`,
    args: [lang, base, entryId],
  })).rows as any[];
  const [top, ...rest] = rows;
  const senses: string[] = ["Indonesian", "German"].includes(lang) ? await explain(JSON.parse(top.senses).slice(0, 5), lang) : JSON.parse(top.senses);
  const examples = (JSON.parse(top.examples) as Example[]).slice(0, 2);
  return {
    entry_id: top.id,
    jlpt: top.jlpt,
    word: base,
    originalWord: base !== word ? word : undefined,
    ...forms,
    language: lang,
    reading: top.reading,
    meaning: senses.length > 1 ? senses.slice(0, 5).map((s, i) => `${i + 1}. ${s}`).join("\n") : senses[0],
    translation: senses[0],
    examples: examples.map((x) => (x.en ? `${x.text}\n${x.en}` : x.text)),
    words: await keyWords(examples.map((x) => x.text), base, lang),
    difficulty_hint: await difficulty(base, lang, !!top.common, top.jlpt),
    frequency_hint: lang !== "Japanese" ? "sometimes" : top.common ? "common" : examples.length ? "sometimes" : "rare",
    word_class: top.word_class,
    others: rest.map((r) => ({ entry_id: r.id, word: r.word, reading: r.reading, translation: JSON.parse(r.senses)[0] })),
  };
}

// Where the pitch falls (0 = it doesn't), most common first; null without the pitch accent add-on
export async function pitchAccent(word: string, reading: string | null): Promise<number[] | null> {
  const db = await getDictDB();
  const kana = toHiragana(reading ?? word);
  let row = (await db.execute({ sql: "SELECT accents FROM pitch WHERE word=? AND reading=?", args: [word, kana] })).rows[0];
  if (!row) {
    // Kana words are often listed under a rare kanji (ちょっと as 一寸): try the other spellings of the best matching entry
    const { rows } = await db.execute({ sql: "SELECT entry_id, reading FROM forms WHERE language='Japanese' AND form=? ORDER BY rank, entry_id", args: [word] });
    const entry = rows.find((r) => toHiragana(String(r.reading ?? word)) === kana);
    if (entry) row = (await db.execute({ sql: "SELECT p.accents FROM pitch p CROSS JOIN forms f ON f.language='Japanese' AND f.form=p.word WHERE p.reading=? AND f.entry_id=? ORDER BY f.rank LIMIT 1", args: [kana, entry.entry_id] })).rows[0];
  }
  return row ? JSON.parse(String(row.accents)) : null;
}

// ── English → word search ───────────────────────────────────────────────

export interface EnglishMatch {
  entry_id: number;
  word: string;
  reading: string | null;
  translation: string;
  word_class: string;
  common: boolean;
  exact?: boolean; // the meaning is just the query
}

// Japanese words typed in Latin letters: neko, tabeta, rāmen
export async function searchRomaji(query: string): Promise<EnglishMatch[]> {
  const found = new Map<number, EnglishMatch>();
  for (const kana of new Set([romajiToKana(query), romajiToKana(query, "お")])) {
    if (!kana) continue;
    for (const spelling of [kana, toKatakana(kana), toKatakana(kana).replace(/([オコソトノホモヨロゴゾドボポョ])ウ/g, "$1ー")]) {
      const base = await findBaseForm(spelling, "Japanese");
      if (!base) continue;
      for (const e of ((await findEntries([base], "Japanese")).get(base) ?? []).slice(0, 5)) {
        if (!found.has(e.id)) found.set(e.id, { entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0], word_class: e.word_class, common: !!e.common });
      }
    }
  }
  return [...found.values()].sort((a, b) => Number(b.common) - Number(a.common)).slice(0, 8);
}

const normalizeGloss = (s: string) =>
  // The bracket pattern allows one nested pair: "dog (Canis (lupus) familiaris)"
  s.toLowerCase().replace(/\((?:[^()]|\([^()]*\))*\)/g, " ").replace(/[^\p{L}\p{N}']+/gu, " ").trim().replace(/^(to|an?|the) (?=.)/, "");

export async function searchEnglish(query: string, lang: string): Promise<EnglishMatch[]> {
  const q = normalizeGloss(query);
  if (!q) return [];
  const rows = (await (await getDictDB()).execute({
    sql: `SELECT e.id, e.word, e.word_class, e.common, e.senses, json_array_length(e.examples) examples
          FROM glosses g JOIN entries e ON e.id=g.rowid
          WHERE glosses MATCH ? AND e.language=? ORDER BY e.common DESC, g.rank LIMIT 2000`,
    args: [q.split(" ").map((t) => `"${t}"`).join(" "), lang],
  })).rows as any[];
  const best = rows
    .map((row) => ({ row, ...scoreSenses(JSON.parse(row.senses), q, ["Japanese", "Chinese"].includes(lang) ? "; " : /[;,] (?![^(]*\))/) }))
    .map((m) => ({ ...m, score: m.score + (m.row.common ? 30 : 0) + m.row.examples * 2 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, ["Chinese", "Indonesian", "German"].includes(lang) ? 100 : 20);
  if (!best.length) return [];
  if (lang === "Indonesian" || lang === "German") {
    // These dictionaries don't say which words are common either, but common ones are in many of its example sentences
    const seen = await exampleWords(lang);
    for (const m of best) m.score += Math.min(6, Math.log2(1 + (seen.get(m.row.word.toLowerCase()) ?? 0))) * 8;
    best.sort((a, b) => b.score - a.score).splice(20);
  }
  if (lang === "Chinese") {
    // The Chinese dictionary doesn't say which words are common, but common words start many others: 吃, 吃饭, 吃惊…
    for (const m of best) {
      const { n } = (await (await getDictDB()).execute({
        sql: "SELECT COUNT(*) n FROM (SELECT 1 FROM forms WHERE language=? AND form>=? AND form<? LIMIT 200)",
        args: [lang, m.row.word, m.row.word + "\uFFFF"],
      })).rows[0];
      m.score += Math.log2(Number(n) + 1) * 4;
    }
    best.sort((a, b) => b.score - a.score).splice(20);
  }
  const readings = (await (await getDictDB()).execute({
    sql: `SELECT f.entry_id, f.reading FROM forms f JOIN entries e ON e.id=f.entry_id AND f.form=e.word
          WHERE f.language=? AND f.form IN (${best.map(() => "?").join(",")})`,
    args: [lang, ...best.map((m) => m.row.word)],
  })).rows;
  return best.map(({ row, sense, exact }) => ({
    exact,
    entry_id: row.id,
    word: row.word,
    reading: (readings.find((r) => r.entry_id === row.id)?.reading as string) ?? null,
    translation: sense,
    word_class: row.word_class,
    common: !!row.common,
  }));
}

// How often each word is used in a dictionary's example sentences
let counted: { key: string; words: Map<string, number> } | null = null;
async function exampleWords(lang: string): Promise<Map<string, number>> {
  const db = await getDictDB();
  const key = `${lang}/${(await db.execute({ sql: "SELECT MAX(installed_at) t FROM packs WHERE language=?", args: [lang] })).rows[0].t}`;
  if (counted?.key === key) return counted.words;
  const words = new Map<string, number>();
  for (const r of (await db.execute({ sql: "SELECT examples FROM entries WHERE language=? AND examples<>'[]'", args: [lang] })).rows) {
    for (const { text } of JSON.parse(String(r.examples)) as Example[]) for (const w of text.toLowerCase().match(/\p{L}+/gu) ?? []) {
      const plain = w.replace(/(?<=.{3})nya$/, "");
      words.set(plain, (words.get(plain) ?? 0) + 1);
    }
  }
  counted = { key, words };
  return words;
}

// A meaning that is exactly the query beats one that mentions it, and earlier meanings beat later ones
function scoreSenses(senses: string[], q: string, between: string | RegExp) {
  let best = { score: 0, sense: senses[0], exact: false };
  senses.forEach((sense, i) => sense.split(between).forEach((gloss, j) => {
    const g = normalizeGloss(gloss);
    const score = g === q ? 100 - i * 10 - j * 3
      : ` ${g} `.includes(` ${q} `) ? 45 - i * 5 - j - Math.min(g.length - q.length, 20)
      : 0;
    if (score > best.score) best = { score, sense, exact: g === q };
  }));
  return best;
}

// Only Japanese data says how common a word is and in which school year its kanji are taught
export async function difficulty(word: string, lang: string, common: boolean, jlpt: number | null = null) {
  if (lang !== "Japanese") return "intermediate";
  if (jlpt) return jlpt >= 4 ? "beginner" : jlpt >= 2 ? "intermediate" : "advanced";
  if (!common) return "advanced";
  const grades = (await kanjiInfo(word)).map((k) => k.grade ?? 99);
  return grades.every((g) => g <= 4) ? "beginner" : "intermediate";
}

// Other dictionary words used in the example sentences
export async function keyWords(texts: string[], word: string, lang: string): Promise<string[]> {
  let candidates: string[] = [];
  const verbs = new Set<string>(); // German ones put together: steht … auf
  if (lang === "Japanese") {
    const tokens = (await Promise.all(texts.map(analyzeJapanese))).flat();
    candidates = tokens
      .filter((t) => ["名詞", "動詞", "形容詞", "副詞"].includes(t.pos) && !["非自立", "代名詞", "数", "接尾"].includes(t.pos_detail_1))
      .map((t) => (t.basic_form === "*" ? t.surface_form : t.basic_form))
      .filter((t) => t !== "する");
  } else if (lang === "Chinese") {
    candidates = (await segmentChinese(texts)).flat();
  } else if (lang === "German") {
    for (const text of texts) {
      const words = [...text.matchAll(/\p{L}[\p{L}\p{M}'’-]*/gu)].map((m) => ({ text: m[0], index: m.index }));
      for (const w of await joinVerbs(text, words)) {
        if (w.verb) verbs.add(w.verb);
        if (w.verb || w.text.length > 3) candidates.push(w.verb ?? w.text);
      }
    }
  } else {
    candidates = texts.join(" ").match(/\p{L}[\p{L}\p{M}'’-]*/gu)?.filter((t) => lang === "Korean" || t.length > 3) ?? [];
  }
  const found = new Set<string>();
  for (const c of new Set(candidates)) {
    const base = verbs.has(c) ? c : await findBaseForm(c, lang);
    if (base && base !== word) found.add(base);
    if (found.size === 8) break;
  }
  return [...found];
}

export async function kanjiInfo(word: string) {
  const chars = [...new Set(word.match(KANJI) ?? [])];
  if (!chars.length) return [];
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT * FROM kanji WHERE literal IN (SELECT value FROM json_each(?))",
    args: [JSON.stringify(chars)],
  });
  const found = new Map(rows.map((r): [string, any] => [String(r.literal), { ...r }]));
  return chars.map((c) => found.get(c)).filter(Boolean);
}

// Memory aid: what each kanji in the word means
export async function kanjiHint(word: string): Promise<string | null> {
  const info = await kanjiInfo(word);
  return info.length ? info.map((k) => `${k.literal} = ${k.meanings.split(", ").slice(0, 3).join(", ")}`).join("\n") : null;
}

// Closest spellings for a word that isn't in the dictionary
export async function suggest(word: string, lang: string): Promise<string[]> {
  const w = word.toLowerCase();
  const chars = [...w];
  const db = await getDictDB();
  // Kanji typos are mostly in a later character (日本吾 → 日本語), and few words share the first one
  const prefix = chars.slice(0, /\p{Script=Han}/u.test(w) ? 1 : Math.ceil(chars.length / 2)).join("");
  const rows = (await db.execute({
    sql: "SELECT DISTINCT form, rank FROM forms WHERE language=? AND form>=? AND form<? ORDER BY rank LIMIT 5000",
    args: [lang, prefix, prefix + "\uFFFF"],
  })).rows;
  const near = chars.length > 2 ? await oneAway(chars, lang) : [];
  const limit = Math.max(1, Math.floor(chars.length / 3));
  const scored = [
    ...near.map((r) => ({ form: String(r.form), rank: Number(r.rank), d: 1 })),
    ...rows.map((r) => ({ form: String(r.form), rank: Number(r.rank), d: distance(w, String(r.form).toLowerCase()) })),
  ].filter((x) => x.d <= limit);
  const alike = lang === "Japanese" ? await soundsLike(w, scored.map((x) => x.form)) : new Set<string>();
  // Two kanji have too many neighbours: 山林 is no guess for 山田
  if (/^\p{Script=Han}{2}$/u.test(w)) return [...new Set(scored.filter((x) => alike.has(x.form)).sort((x, y) => x.rank - y.rank).map((x) => x.form))].slice(0, 6);
  scored.sort((x, y) => x.d - y.d || Number(alike.has(y.form)) - Number(alike.has(x.form)) || x.rank - y.rank);
  return [...new Set(scored.map((x) => x.form))].slice(0, 6);
}

export interface FoundWord { entry_id: number; word: string; reading: string | null; translation: string }

// Longer words with this text in them, the ones that start with it first: 田文 → 山田文法
export async function containing(text: string, lang: string, except?: number): Promise<FoundWord[]> {
  const length = [...text].length, kanji = /\p{Script=Han}/u.test(text);
  if (!["Japanese", "Chinese"].includes(lang) || length > 20 || (!kanji && length < 2)) return [];
  const db = await getDictDB();
  const starts = (await db.execute({
    sql: "SELECT form FROM forms WHERE language=? AND form>? AND form<? GROUP BY form ORDER BY MIN(rank), length(form) LIMIT 30", args: [lang, text, text + "\uFFFF"],
  })).rows.map((r) => String(r.form));
  // Two kana turn up inside too many words to mean anything
  const inside = !kanji && length < 3 ? [] : (await db.execute({
    sql: "SELECT form FROM forms WHERE language=? AND instr(form,?)>1 GROUP BY form ORDER BY MIN(rank), length(form) LIMIT 30", args: [lang, text],
  })).rows.map((r) => String(r.form));
  const entries = await findEntries([...starts, ...inside], lang);
  const seen = new Set([except]);
  const pick = (forms: string[], most: number) => {
    const out: FoundWord[] = [];
    for (const form of forms) {
      const e = entries.get(form)![0];
      if (out.length === most) break;
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      out.push({ entry_id: e.id, word: kanji ? form : e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] });
    }
    return out;
  };
  const first = pick(starts, 6);
  return [...first, ...pick(inside, 10 - first.length)];
}

// Which of these are easily typed for the word: the same but for a long or voiced sound (べんきょ, べんきょう), or for one kanji with the same reading (日本吾, 日本語)
async function soundsLike(word: string, forms: string[]): Promise<Set<string>> {
  const plain = (kana: string) => toHiragana(kana).normalize("NFD").replace(/[\u3099\u309Aうーっ]/g, "").replace(/[ぁぃぅぇぉゃゅょゎ]/g, (c) => String.fromCodePoint(c.codePointAt(0)! + 1));
  const chars = [...word];
  const swapped = new Map<string, [string, string]>();
  for (const form of forms) {
    const other = [...form];
    const at = other.length === chars.length ? chars.flatMap((c, i) => (c === other[i] ? [] : [i])) : [];
    if (at.length === 1 && /^\p{Script=Han}{2}$/u.test(chars[at[0]] + other[at[0]])) swapped.set(form, [chars[at[0]], other[at[0]]]);
  }
  const readings = new Map<string, string[]>();
  const kanji = [...new Set([...swapped.values()].flat())].slice(0, 500);
  if (kanji.length) {
    const { rows } = await (await getDictDB()).execute({ sql: `SELECT literal, readings FROM kanji WHERE literal IN (${kanji.map(() => "?").join(",")})`, args: kanji });
    // Only the Chinese-derived readings, which are written in katakana
    for (const r of rows) readings.set(String(r.literal), String(r.readings).split("、").filter((x) => /^[\u30A1-\u30FA]/.test(x)));
  }
  return new Set(forms.filter((form) => {
    const pair = swapped.get(form);
    return pair ? readings.get(pair[0])?.some((r) => readings.get(pair[1])?.includes(r)) : plain(form) === plain(word);
  }));
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
const HIRAGANA = range(0x3041, 0x3096), KATAKANA = [...range(0x30A1, 0x30FA), "ー"], LATIN = range(97, 122);

// Words one wrong, missing, extra or swapped character away, wherever it is: コンピョーター → コンピューター, クリスト教 → キリスト教
async function oneAway(chars: string[], lang: string) {
  const db = await getDictDB();
  const word = chars.join(""), rest = chars.slice(1).join("");
  if (chars.length > 20) return [];
  const letters = [...(/[\u3041-\u3096]/.test(word) ? HIRAGANA : []), ...(/[\u30A1-\u30FA]/.test(word) ? KATAKANA : []), ...(/[a-z]/.test(word) ? LATIN : [])];
  const tries = new Set<string>();
  for (let i = 0; i <= chars.length; i++) {
    const before = chars.slice(0, i).join(""), after = chars.slice(i + 1).join("");
    if (i < chars.length) tries.add(before + after);
    if (i < chars.length - 1) tries.add(before + chars[i + 1] + chars[i] + chars.slice(i + 2).join(""));
    for (const c of letters) { tries.add(before + c + after); tries.add(before + c + chars.slice(i).join("")); }
  }
  tries.delete(word);
  const rows = [];
  const all = [...tries];
  for (let i = 0; i < all.length; i += 1000) {
    const some = all.slice(i, i + 1000);
    rows.push(...(await db.execute({ sql: `SELECT form, MIN(rank) rank FROM forms WHERE language=? AND form IN (${some.map(() => "?").join(",")}) GROUP BY form`, args: [lang, ...some] })).rows);
  }
  // There are too many kanji to try each one, so a wrong first kanji is found by the rest of the word
  if (/^\p{Script=Han}/u.test(word)) {
    rows.push(...(await db.execute({ sql: "SELECT form, MIN(rank) rank FROM forms WHERE language=? AND substr(form,2) IN (?,?) GROUP BY form ORDER BY rank LIMIT 50", args: [lang, rest, word] })).rows);
  }
  return rows;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// A dictionary word related to the deck: shares a kanji, or appears in its example sentences
export async function discover(cards: { word: string; words: string[] }[], lang: string, known: string[] = []): Promise<WordData | null> {
  const owned = new Set([...cards.map((c) => c.word), ...known]);
  const candidates = new Set(cards.flatMap((c) => c.words));
  if (lang === "Japanese") {
    const kanji = shuffle([...new Set(cards.flatMap((c) => c.word.match(KANJI) ?? []))]).slice(0, 5);
    if (kanji.length) {
      const r = await (await getDictDB()).execute({
        sql: `SELECT word FROM entries WHERE pack='jmdict' AND common=1 AND (${kanji.map(() => "word LIKE ?").join(" OR ")})`,
        args: kanji.map((k) => `%${k}%`),
      });
      for (const row of r.rows) candidates.add(String(row.word));
    }
  }
  for (const word of shuffle([...candidates])) {
    if (owned.has(word)) continue;
    const data = await lookup(word, lang);
    if (data && !owned.has(data.word)) return data;
  }
  return null;
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function cardInsert(deckId: string, d: Omit<WordData, "others">, isDiscovery = false, id: string = randomUUID()) {
  return {
    sql: `INSERT INTO cards (id,deck_id,word,language,meaning,reading,examples,words,translation,difficulty_hint,
            frequency_hint,word_class,ease_factor,is_discovery,notes)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    args: [id, deckId, d.word, d.language, d.meaning, d.reading, JSON.stringify(d.examples), JSON.stringify(d.words),
      d.translation, d.difficulty_hint, d.frequency_hint, d.word_class, startingEase(d.difficulty_hint),
      isDiscovery ? 1 : 0, d.notes || null],
  };
}

export async function saveCard(deckId: string, d: Omit<WordData, "others">, isDiscovery = false): Promise<string> {
  const id = randomUUID();
  await getDB().execute(cardInsert(deckId, d, isDiscovery, id));
  return id;
}
