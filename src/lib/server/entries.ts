// Finding entries and forms in the installed dictionaries. The rules of single languages build on this.
import MEANINGS from "#lib/languages/first-meanings.json" with { type: "json" };
import { rules, type Arranged } from "#lib/languages/server.ts";
import { getDictDB, type Example } from "./dict-db";

const MEANT: Record<string, Record<string, string>> = MEANINGS;

export async function isForm(form: string, lang: string) {
  const r = await (await getDictDB()).execute({ sql: "SELECT 1 FROM forms WHERE language=? AND form=? LIMIT 1", args: [lang, form] });
  return r.rows.length > 0;
}

export interface Entry { id: number; form: string; word: string; reading: string | null; common: number; jlpt: number | null; word_class: string; senses: string; rank: number }

// All entries for each spelling, best match first
export async function findEntries(forms: Iterable<string>, lang: string): Promise<Map<string, Entry[]>> {
  const db = await getDictDB();
  const all = [...new Set(forms)];
  const byForm = new Map<string, Entry[]>();
  for (let i = 0; i < all.length; i += 500) {
    const chunk = all.slice(i, i + 500);
    const rows = (await db.execute({
      sql: `SELECT e.id, e.word, e.common, e.jlpt, e.word_class, e.senses, f.form, f.reading, f.rank FROM forms f JOIN entries e ON e.id=f.entry_id
            WHERE f.language=? AND f.form IN (${chunk.map(() => "?").join(",")}) ORDER BY f.rank, e.id`,
      args: [lang, ...chunk],
    })).rows as unknown as Entry[];
    for (const row of rows) byForm.set(row.form, [...(byForm.get(row.form) ?? []), row]);
  }
  for (const [form, entries] of byForm) byForm.set(form, arranged(lang, form, entries));
  return byForm;
}

// The entries of a form, the likeliest and its usual meaning first: what a language says itself, or else what example sentences
// showed for the word (see scripts/first-meanings.mjs)
export function arranged<T extends Arranged>(lang: string, form: string, entries: T[]): T[] {
  const own = rules(lang).arrange?.(form, entries) ?? entries, words = MEANT[lang];
  if (!words || !Object.hasOwn(words, form)) return own; // "constructor" is a word too
  const start = words[form];
  const at = own.findIndex((e) => e.senses.includes(JSON.stringify(start).slice(1, -1)) && (JSON.parse(e.senses) as string[]).some((s) => s.startsWith(start)));
  if (at < 0) return own;
  const senses: string[] = JSON.parse(own[at].senses), sense = senses.findIndex((s) => s.startsWith(start));
  return [{ ...own[at], senses: JSON.stringify([senses[sense], ...senses.filter((_, i) => i !== sense)]) }, ...own.filter((_, i) => i !== at)];
}

export interface FoundWord { entry_id: number; word: string; reading: string | null; translation: string }

export interface EnglishMatch {
  entry_id: number;
  word: string;
  reading: string | null;
  translation: string;
  word_class: string;
  common: boolean;
  exact?: boolean; // the meaning is just the query
}

// A part of a word that isn't in the dictionary itself. Parts the dictionary lacks too have no entry_id.
export interface WordPart { word: string; entry_id?: number; reading?: string | null; translation?: string; common?: boolean; name?: boolean }

// A dictionary word found in a text
export interface Hit { entry: Entry; word: string; sentence: string }

// Which of these words are in a word list of the language, and whether it has one
export async function inLists(words: string[], lang: string): Promise<{ listed: Set<string>; has: boolean }> {
  const db = await getDictDB(), { rows } = await db.execute({ sql: "SELECT DISTINCT word FROM levels WHERE language=? AND word IN (SELECT value FROM json_each(?))", args: [lang, JSON.stringify(words)] });
  return { listed: new Set(rows.map((r) => String(r.word))), has: rows.length > 0 || (await db.execute({ sql: "SELECT 1 FROM levels WHERE language=? LIMIT 1", args: [lang] })).rows.length > 0 };
}

// Whether a form is meant as a word of its own, because the level lists have it as one: heiß is "hot", and not a form of heißen
export async function isOwnWord(form: string, base: string, lang: string): Promise<boolean> {
  const { listed } = await inLists([form, base], lang);
  if (!listed.has(form) || !listed.has(base)) return listed.has(form);
  const entries = await findEntries([form, base], lang), kind = (word: string) => entries.get(word)?.[0].word_class;
  return kind(form) !== kind(base);
}

// How much the dictionary says about a word, which is more for common ones
export async function contentSize(form: string, lang: string): Promise<number> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT SUM(json_array_length(e.senses) + json_array_length(e.examples)) size FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language=? AND f.form=?", args: [lang, form],
  });
  return Number(rows[0].size ?? 0);
}

// The first entry with this spelling
export async function firstEntry(form: string, lang: string): Promise<number | undefined> {
  const entry = (await findEntries([form], lang)).get(form)?.[0];
  return entry && Number(entry.id);
}

// The spelling the dictionary lists, as typed or in small letters
export async function listed(word: string, lang: string): Promise<string | null> {
  for (const form of new Set([word, word.toLowerCase()])) if (await isForm(form, lang)) return form;
  return null;
}
// The word this is a form of
export async function formOf(word: string, lang: string): Promise<string | null> {
  for (const form of new Set([word, word.toLowerCase()])) {
    const [base] = await baseWords(form, lang);
    if (base) return base;
  }
  return null;
}

export interface BaseRow { lemma: string; n: number; size: number; verb: number }
export type Prefer = (rows: BaseRow[], form: string) => BaseRow | undefined | Promise<BaseRow | undefined>;
// The words a form comes from, the one with the most meanings first: went → go, wend.
// `prefer` picks a better first one. CROSS JOIN keeps SQLite from starting with every form in the language, which takes minutes.
export async function baseWords(form: string, lang: string, prefer?: Prefer): Promise<string[]> {
  if (rules(lang).wiktionary?.notForms?.has(form)) return []; // older installs have them
  const { rows } = await (await getDictDB()).execute({
    sql: `SELECT i.lemma, i.n, SUM(json_array_length(e.senses) + json_array_length(e.examples)) size, MIN(e.word_class='verb') verb
          FROM (SELECT lemma, COUNT(*) n FROM inflections WHERE language=? AND form=? AND lemma<>form GROUP BY lemma) i
          CROSS JOIN forms f ON f.language=? AND f.form=i.lemma CROSS JOIN entries e ON e.id=f.entry_id
          GROUP BY i.lemma ORDER BY i.n>1 DESC, size DESC, i.lemma`, // listed once is often dialect or a misspelling
    args: [lang, form, lang],
  });
  const [longest] = rows, first = rows.length > 1 && (await prefer?.(rows as unknown as BaseRow[], form));
  if (first) rows.unshift(...rows.splice(rows.indexOf(first as any), 1));
  return rows.filter((r, i) => !i || r === longest || (Number(r.n) > 1 && Number(r.size) >= 10)).map((r) => String(r.lemma));
}

// "active of baca", "alternative spelling of gua": a meaning that only points at another word
export function pointsTo(sense: string): string | null {
  const m = sense.match(/^(?:\([^)]*\) )?([a-z][a-z,\/ -]*) of [“"]?([\p{L}-]+)[”"]?[.;]?$/iu);
  const words = /^(active|passive|basic|imperative|infinitive|informal|colloquial|alternative|nonstandard|superseded|obsolete|archaic|dated|synonym|contraction|clipping|apocopic|syncopic|apheretic|prokem|misspelling|stative|causative|jussive|reflexive|plural|female equivalent|feminine equivalent|nominalization|gerund|equative|superlative)\b/i;
  return m && words.test(m[1]) ? m[2] : null;
}

// "female equivalent of Lehrer (“teacher”)", "female equivalent of Freund"
// but not "feminine of le: the"
export const FEMALE = /^fe(?:male|minine)(?: (?:equivalent|singular|form))? of ([\p{L}\p{M}'’-]+)(?: \(“([^”]+)”\))?(?=$|[ .])/u;

// "active of baca" → "active of baca: to read"
export async function explain(senses: string[], lang: string, bases = (form: string) => baseWords(form, lang)): Promise<string[]> {
  return Promise.all(senses.map(async (sense) => {
    const [, man, meaning] = sense.match(FEMALE) ?? [];
    if (man) {
      const own = meaning ?? (JSON.parse((await findEntries([man], lang)).get(man)?.[0].senses ?? "[null]") as (string | null)[])[0];
      const his = own?.replace(/ \((?:male|of unspecified)[^)]*\)/, ""); // tourist (male or of unspecified gender)
      return his && !pointsTo(his) ? `${his.replace(/[.;]$/, "")} (female)` : sense;
    }
    let target = pointsTo(sense);
    for (let step = 0; target && step < 3; step++) {
      const base: string | null = (await findEntries([target], lang)).has(target) ? target : (await bases(target))[0] ?? null;
      const entries = base ? (await findEntries([base], lang)).get(base)! : [];
      const meanings: string[] = entries.flatMap((e) => JSON.parse(e.senses).slice(0, 1));
      const own = meanings.find((m) => !pointsTo(m));
      if (own) return `${sense.replace(/[.;]$/, "")}: ${own}`;
      target = meanings.map(pointsTo).find((t) => t && t !== target) ?? null;
    }
    return sense;
  }));
}

// The places of words in the list of the most used ones, for languages that have one
export async function places(words: string[], lang: string): Promise<Map<string, number>> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT word, MIN(place) place FROM levels WHERE language=? AND level IS NULL AND word IN (SELECT value FROM json_each(?)) GROUP BY word", args: [lang, JSON.stringify(words)],
  });
  return new Map(rows.map((r) => [String(r.word), Number(r.place)]));
}

// How much words are used: from the level list of the language, or else from the example sentences in its dictionary, if it has them
export async function usage(words: string[], lang: string, examples = true): Promise<{ uses: Map<string, number>; listed: boolean }> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT word, MIN(place) place FROM levels WHERE language=? AND place IS NOT NULL AND word IN (SELECT value FROM json_each(?)) GROUP BY word", args: [lang, JSON.stringify(words)],
  });
  // Lists have either counts, saved as -count to sort by, or places: 1 is the most used
  if (rows.length) return { listed: true, uses: new Map(rows.map((r) => [String(r.word), Number(r.place) < 0 ? -Number(r.place) : 1e5 / Number(r.place)])) };
  const hasList = (await (await getDictDB()).execute({ sql: "SELECT 1 FROM levels WHERE language=? AND place IS NOT NULL LIMIT 1", args: [lang] })).rows.length > 0;
  if (hasList || !examples) return { listed: hasList, uses: new Map() };
  const counted = await exampleWords(lang);
  return { listed: false, uses: new Map(words.map((w) => [w, counted.get(w.toLowerCase()) ?? 0])) };
}

export async function usedWords(lang: string, most: number): Promise<string[]> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT word FROM levels WHERE language=? AND level IS NULL GROUP BY word ORDER BY MIN(place) LIMIT ?", args: [lang, most],
  });
  return rows.map((r) => String(r.word));
}

// Worked out once, and again after a dictionary of the language changes
const kept = new Map<string, { key: string; value: Promise<unknown> }>();
export async function keep<T>(name: string, lang: string, make: () => Promise<T>): Promise<T> {
  const { rows } = await (await getDictDB()).execute({ sql: "SELECT id, installed_at FROM packs WHERE language=? ORDER BY id", args: [lang] });
  const key = JSON.stringify(rows), found = kept.get(`${name}/${lang}`);
  if (found?.key === key) return found.value as Promise<T>;
  const value = make();
  kept.set(`${name}/${lang}`, { key, value });
  value.catch(() => kept.delete(`${name}/${lang}`));
  return value;
}

// How common words are, for dictionaries that don't say: common ones are in many of the example sentences.
// `root` takes off what isn't part of the word.
let counted: { key: string; words: Map<string, number> } | null = null;
export async function commonInExamples(list: string[], lang: string, root = (word: string) => word): Promise<number[]> {
  const words = await exampleWords(lang, root);
  return list.map((word) => Math.min(6, Math.log2(1 + (words.get(word.toLowerCase()) ?? 0))) * 8);
}
export async function exampleWords(lang: string, root = (word: string) => word): Promise<Map<string, number>> {
  const db = await getDictDB();
  const key = `${lang}/${(await db.execute({ sql: "SELECT MAX(installed_at) t FROM packs WHERE language=?", args: [lang] })).rows[0].t}`;
  if (counted?.key === key) return counted.words;
  const words = new Map<string, number>();
  for (const r of (await db.execute({ sql: "SELECT examples FROM entries WHERE language=? AND examples<>'[]'", args: [lang] })).rows) {
    for (const { text } of JSON.parse(String(r.examples)) as Example[]) for (const w of text.toLowerCase().match(/\p{L}[\p{L}\p{M}]*/gu) ?? []) {
      const plain = root(w);
      words.set(plain, (words.get(plain) ?? 0) + 1);
    }
  }
  counted = { key, words };
  return words;
}
