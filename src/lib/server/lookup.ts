// Offline word lookup on top of the installed dictionaries.
import { randomUUID } from "node:crypto";
import { getDB } from "./db";
import { breathe } from "./pace";
import { getDictDB, type Example } from "./dict-db";
import { installedLanguages } from "./dictionaries";
import { levelOf } from "./levels";
import { arranged, findEntries, formOf, isForm, listed, type EnglishMatch, type FoundWord } from "./entries";
import { byAccents, byLetters, language, LANGUAGES, levelDifficulty, levelName } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { sentencesWith } from "./sentences";
import { NO_SENTENCE } from "./wiktionary";
import { shuffle } from "#lib/shuffle.ts";
import { startingEase } from "#lib/srs.ts";

export interface WordData {
  word: string;
  originalWord?: string;
  sound?: string; // the kana that was looked up, when the word is shown in kanji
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
  level?: string | null; // "N5", "A1"
  others: { entry_id: number; word: string; reading: string | null; translation: string }[];
}

export async function hasDictionary(lang: string) {
  return (await installedLanguages()).includes(lang);
}

export async function detectLanguage(word: string, deckLang?: string | null): Promise<string> {
  if (deckLang && deckLang !== "Auto") return deckLang;
  const written = byLetters(word);
  const installed = await installedLanguages();
  if (written) {
    // Languages with the same letters: the first that has the word
    const others = installed.filter((l) => l !== written && language(l).sharedLetters?.test(word));
    if (!others.length || (installed.includes(written) && (await findBaseForm(word, written, false)))) return written;
    for (const lang of others) if (!installed.includes(written) || (await findBaseForm(word, lang, false))) return lang;
    return written;
  }
  for (const lang of installed) {
    if (language(lang).latin && (await findBaseForm(word, lang, false))) return lang;
  }
  return byAccents(word) ?? (/[^\x00-\x7F]/.test(word) ? "French" : "English");
}

// Japanese typed while a deck in another language is chosen is still looked up as Japanese. Chinese shares the kanji, but not the kana.
export async function typedLanguage(text: string, deckLang: string | null): Promise<string | null> {
  const other = deckLang && LANGUAGES.find((l) => l !== deckLang && language(l).isTyped?.(text, deckLang));
  return other && (await hasDictionary(other)) ? other : deckLang;
}

// Splits a pasted word list. Where words are separated by spaces, phrases the dictionary has stay whole: au revoir
export async function splitWords(text: string, lang: string): Promise<string[]> {
  if (language(lang).unspaced) return text.split(/[\s,，、;；]+/).filter(Boolean);
  const out: string[] = [];
  for (const line of text.split(/[\n\r\t,;，；]+/)) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < parts.length;) {
      await breathe();
      let n = Math.min(5, parts.length - i);
      for (; n > 1; n--) {
        const phrase = parts.slice(i, i + n).join(" ");
        if ((await isForm(phrase, lang)) || (await isForm(phrase.toLowerCase(), lang))) break;
        if (await rules(lang).isPhrase?.(phrase)) break;
      }
      out.push(parts.slice(i, i + n).join(" "));
      i += n;
    }
  }
  return out;
}

// Dictionary form of a word (潤んだ → 潤む), or null if no installed dictionary has it.
// With `guess`, a language may also work out forms its dictionary doesn't list.
export async function findBaseForm(word: string, lang: string, guess = true, typed = false): Promise<string | null> {
  const { baseForm } = rules(lang);
  return baseForm ? baseForm(word, guess, typed) : (await listed(word, lang)) ?? formOf(word, lang);
}

// How hard a word is: by its level, or else as its language guesses
export async function difficulty(word: string, lang: string, common: boolean, level: number | null = null): Promise<string> {
  return levelDifficulty(lang, level) ?? (await rules(lang).difficulty?.(word, common)) ?? "intermediate";
}

// The examples of an entry: short sentences, long ones, which are often from old books, and what isn't a sentence to learn from:
// pieces such as "в Росси́и", lines of a poem, quotes with an editor's notes, patterns such as "X me gusta", and those in Latin letters where the language has its own
function byEase(examples: Example[], lang: string): { short: Example[]; long: Example[]; pieces: Example[] } {
  const { explainsItself, latin, unspaced } = language(lang), short: Example[] = [], long: Example[] = [], pieces: Example[] = [];
  for (const x of examples) {
    const text = x.text.trim(), whole = (x.en || explainsItself) && (unspaced || text.split(/\s+/).length > 2) && !/^\p{Ll}|[[\]\n]| \/ |^X /u.test(text) && (latin || /[^\x00-\x7F]/.test(text));
    (!whole ? pieces : text.length > 80 ? long : short).push(x);
  }
  return { short, long, pieces };
}

// entryId picks one entry when several share the same spelling. `typed` when someone looks the word up, and not when it comes from a list.
export async function lookup(word: string, lang: string, entryId = 0, typed = false): Promise<WordData | null> {
  const db = await getDictDB();
  // An entry of the word itself was asked for: "went" as a noun
  const asked = entryId && (await db.execute({ sql: "SELECT 1 FROM forms WHERE language=? AND form=? AND entry_id=?", args: [lang, word, entryId] })).rows.length;
  const base = asked ? word : await findBaseForm(word, lang, true, typed);
  if (!base) return null;
  const { explain, heading, marksCommon, related, sentences = sentencesWith } = rules(lang);
  const all = (await db.execute({
    sql: "SELECT e.*, f.reading, f.rank FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language=? AND f.form=? ORDER BY f.rank, e.id", args: [lang, base],
  })).rows as any[];
  const rows = arranged(lang, base, all);
  const [top, ...rest] = [...rows.filter((r) => Number(r.id) === entryId), ...rows.filter((r) => Number(r.id) !== entryId)].slice(0, 12);
  const shown = (typed && heading?.(base, top.word)) || base;
  const listedSenses: string[] = JSON.parse(top.senses).slice(0, 5);
  const senses = (await explain?.(listedSenses)) ?? listedSenses;
  const own = (JSON.parse(top.examples) as Example[]).filter((x) => !NO_SENTENCE.test(x.text)); // older installs have some
  const { short, long, pieces } = byEase(own, lang);
  const examples = (short.length > 1 ? short : [...new Map([...short, ...(await sentences(base, lang)), ...long, ...pieces].map((x) => [x.text, x])).values()]).slice(0, 2);
  const level = await levelOf(base, lang, top.jlpt);
  return {
    entry_id: top.id,
    level: levelName(lang, level),
    word: shown,
    ...(shown !== base && { sound: base }),
    originalWord: base !== word ? word : undefined,
    ...(await related?.(word, base)),
    language: lang,
    reading: top.reading,
    meaning: senses.length > 1 ? senses.map((s, i) => `${i + 1}. ${s}`).join("\n") : senses[0],
    translation: senses[0],
    examples: examples.map((x) => (x.en ? `${x.text}\n${x.en}` : x.text)),
    words: await keyWords(examples.map((x) => x.text), shown, lang),
    difficulty_hint: await difficulty(base, lang, !!top.common, level),
    frequency_hint: !marksCommon ? "sometimes" : top.common ? "common" : own.length ? "sometimes" : "rare",
    word_class: top.word_class,
    others: rest.map((r) => ({ entry_id: r.id, word: r.word, reading: r.reading, translation: JSON.parse(r.senses)[0] })),
  };
}

// ── English → word search ───────────────────────────────────────────────

const normalizeGloss = (s: string) =>
  // The bracket pattern allows one nested pair: "dog (Canis (lupus) familiaris)"
  s.toLowerCase().replace(/\((?:[^()]|\([^()]*\))*\)/g, " ").replace(/[^\p{L}\p{N}']+/gu, " ").trim().replace(/^(to|an?|the) (?=.)/, "");

export async function searchEnglish(query: string, lang: string): Promise<EnglishMatch[]> {
  const { glossBreak, commonness } = rules(lang);
  const q = normalizeGloss(query);
  if (!q) return [];
  const rows = (await (await getDictDB()).execute({
    sql: `SELECT e.id, e.word, e.word_class, e.common, e.senses, json_array_length(e.examples) examples
          FROM glosses g JOIN entries e ON e.id=g.rowid
          WHERE glosses MATCH ? AND e.language=? ORDER BY e.common DESC, g.rank LIMIT 2000`,
    args: [q.split(" ").map((t) => `"${t}"`).join(" "), lang],
  })).rows as any[];
  const best = rows
    .map((row) => ({ row, ...scoreSenses(JSON.parse(row.senses), q, glossBreak ?? /[;,] (?![^(]*\))/) }))
    .map((m) => ({ ...m, score: m.score + (m.row.common ? 30 : 0) + m.row.examples * 2 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, commonness ? 100 : 20);
  if (!best.length) return [];
  if (commonness) {
    const points = await commonness(best.map((m) => m.row.word));
    best.forEach((m, i) => (m.score += points[i]));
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

// A meaning that is exactly the query beats one that mentions it, earlier meanings beat later ones, and words still in use beat old ones
const OLD = /^\([^)]*\b(archaic|obsolete|dated|rare|historical)\b/;
function scoreSenses(senses: string[], q: string, between: string | RegExp) {
  let best = { score: 0, sense: senses[0], exact: false };
  senses.forEach((sense, i) => sense.split(between).forEach((gloss, j) => {
    const g = normalizeGloss(gloss);
    const score = g === q ? 100 - i * 10 - j * 3 - (OLD.test(sense) ? 40 : 0)
      : ` ${g} `.includes(` ${q} `) ? 45 - i * 5 - j - Math.min(g.length - q.length, 20)
      : 0;
    if (score > best.score) best = { score, sense, exact: g === q };
  }));
  return best;
}

// Other dictionary words used in the example sentences
export async function keyWords(texts: string[], word: string, lang: string): Promise<string[]> {
  const { contentWords, segment, joinWords, shortWords } = rules(lang);
  let candidates: string[] = [];
  const bases = new Set<string>(); // of words that were put together
  if (contentWords) candidates = await contentWords(texts);
  else if (segment) candidates = (await segment(texts)).flat();
  else for (const text of texts) {
    const words = [...text.matchAll(/\p{L}[\p{L}\p{M}'’-]*/gu)].map((m) => ({ text: m[0], index: m.index }));
    const joined: { text: string; base?: string }[] = joinWords ? await joinWords(text, words) : words;
    for (const w of joined) {
      if (w.base) bases.add(w.base);
      if (w.base || shortWords || w.text.length > 3) candidates.push(w.base ?? w.text);
    }
  }
  const found = new Set<string>();
  for (const c of new Set(candidates)) {
    const base = bases.has(c) ? c : await findBaseForm(c, lang);
    if (base && base !== word) found.add(base);
    if (found.size === 8) break;
  }
  return [...found];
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
  const alike = (await rules(lang).soundsLike?.(w, scored.map((x) => x.form))) ?? new Set<string>();
  // Two kanji have too many neighbours: 山林 is no guess for 山田
  if (/^\p{Script=Han}{2}$/u.test(w)) return [...new Set(scored.filter((x) => alike.has(x.form)).sort((x, y) => x.rank - y.rank).map((x) => x.form))].slice(0, 6);
  scored.sort((x, y) => x.d - y.d || Number(alike.has(y.form)) - Number(alike.has(x.form)) || x.rank - y.rank);
  return [...new Set(scored.map((x) => x.form))].slice(0, 6);
}

// Longer words with this text in them, the ones that start with it first: 田文 → 山田文法
export async function containing(text: string, lang: string, except?: number): Promise<FoundWord[]> {
  const length = [...text].length, kanji = /\p{Script=Han}/u.test(text);
  if (!language(lang).unspaced || length > 20 || (!kanji && length < 2)) return [];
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

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
const HIRAGANA = range(0x3041, 0x3096), KATAKANA = [...range(0x30A1, 0x30FA), "ー"], LATIN = range(97, 122), CYRILLIC = [...range(0x430, 0x44F), ..."ёіїєґ'"];

// Words one wrong, missing, extra or swapped character away, wherever it is: コンピョーター → コンピューター, クリスト教 → キリスト教
async function oneAway(chars: string[], lang: string) {
  const db = await getDictDB();
  const word = chars.join(""), rest = chars.slice(1).join("");
  if (chars.length > 20) return [];
  const letters = [...(/[\u3041-\u3096]/.test(word) ? HIRAGANA : []), ...(/[\u30A1-\u30FA]/.test(word) ? KATAKANA : []), ...(/[a-z]/.test(word) ? LATIN : []), ...(/[а-я]/.test(word) ? CYRILLIC : [])];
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

// A dictionary word related to the deck: in its example sentences, or one the language has beside its words
export async function discover(cards: { word: string; words: string[] }[], lang: string, known: string[] = []): Promise<WordData | null> {
  const owned = new Set([...cards.map((c) => c.word), ...known]);
  const candidates = new Set([...cards.flatMap((c) => c.words), ...((await rules(lang).neighbours?.(cards.map((c) => c.word))) ?? [])]);
  for (const word of shuffle([...candidates])) {
    if (owned.has(word)) continue;
    const data = await lookup(word, lang);
    if (data && !owned.has(data.word)) return data;
  }
  return null;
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
