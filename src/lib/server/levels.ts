// Which level a word is: from its dictionary entry (JLPT), or from the word list of a level add-on (HSK, CEFR).
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { getDictDB } from "./dict-db";
import { exampleWords, findEntries } from "./entries";
import { findBaseForm } from "./lookup";

export interface LevelWord { id: number; word: string; level: number }

export async function levelOf(word: string, lang: string, own: number | null = null): Promise<number | null> {
  if (own || !language(lang).levels) return own;
  const spelling = rules(lang).levelSpelling?.(word) ?? word;
  const { rows } = await (await getDictDB()).execute({ sql: "SELECT MIN(level) level FROM levels WHERE language=? AND word=?", args: [lang, spelling] });
  return rows[0].level as number | null;
}

export const breathe = () => new Promise((r) => setImmediate(r)); // let other requests through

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

// Every word with a level that the dictionary has: easiest level first, and the most useful words of each level first
export const gradedWords = (lang: string) => keep<LevelWord[]>("graded", lang, async () => {
  const { levels } = language(lang);
  if (!levels) return [];
  const db = await getDictDB(), place = new Map(levels.list.map(([l], i) => [l, i]));
  const own = (await db.execute({
    sql: "SELECT id, word, jlpt level FROM entries WHERE language=? AND jlpt IS NOT NULL ORDER BY common DESC, json_array_length(examples) DESC, id", args: [lang],
  })).rows;
  if (own.length) return own.map((r) => ({ id: Number(r.id), word: String(r.word), level: Number(r.level) })).sort((a, b) => place.get(a.level)! - place.get(b.level)!);

  const listed = (await db.execute({
    sql: "SELECT word, MIN(level) level, MIN(place) place FROM levels WHERE language=? AND level IS NOT NULL GROUP BY word ORDER BY level, place, word", args: [lang],
  })).rows.map((r) => ({ word: String(r.word), level: Number(r.level), place: r.place }));
  const entries = await findEntries(listed.map((l) => l.word), lang);
  const words = new Map<string, LevelWord>();
  for (const [i, { word, level }] of listed.entries()) {
    const base = entries.has(word) ? word : await findBaseForm(word, lang, !!rules(lang).levelSpelling); // еще → ещё
    if (i % 200 === 0) await breathe();
    if (!base || words.has(base)) continue;
    const entry = (entries.get(base) ?? (await findEntries([base], lang)).get(base))![0];
    words.set(base, { id: entry.id, word: base, level });
  }
  const found = [...words.values()];
  if (listed.length && listed.every((l) => l.place === null)) {
    const used = await exampleWords(lang), uses = (w: LevelWord) => used.get(w.word.toLowerCase()) ?? 0;
    found.sort((a, b) => a.level - b.level || uses(b) - uses(a));
  }
  return found;
});
