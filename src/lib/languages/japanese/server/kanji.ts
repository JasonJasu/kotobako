// What the kanji in a word say about it.
import { getDictDB } from "#lib/server/dict-db.ts";
import { shuffle } from "#lib/shuffle.ts";

const KANJI = /[\u4E00-\u9FFF]/g;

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

// Common words with a kanji in them, the easiest first
export async function kanjiWords(literal: string) {
  const { rows } = await (await getDictDB()).execute({
    sql: `SELECT e.id, e.word, e.senses, e.jlpt, (SELECT reading FROM forms f WHERE f.language='Japanese' AND f.form=e.word AND f.entry_id=e.id LIMIT 1) reading
          FROM entries e WHERE pack='jmdict' AND common=1 AND word LIKE ? ORDER BY jlpt IS NULL, jlpt DESC, json_array_length(examples) DESC LIMIT 24`,
    args: [`%${literal}%`],
  });
  return rows.map((w: any) => ({ id: w.id, word: w.word, reading: w.reading, jlpt: w.jlpt, translation: JSON.parse(w.senses)[0] }));
}

// Memory aid: what each kanji in the word means
export async function kanjiHint(word: string): Promise<string | null> {
  const info = await kanjiInfo(word);
  return info.length ? info.map((k) => `${k.literal} = ${k.meanings.split(", ").slice(0, 3).join(", ")}`).join("\n") : null;
}

// How hard a word is: by its JLPT level, or by the school years its kanji are taught in
export async function difficulty(word: string, common: boolean, jlpt: number | null = null) {
  if (jlpt) return jlpt >= 4 ? "beginner" : jlpt >= 2 ? "intermediate" : "advanced";
  if (!common) return "advanced";
  const grades = (await kanjiInfo(word)).map((k) => k.grade ?? 99);
  return grades.every((g) => g <= 4) ? "beginner" : "intermediate";
}

// Common words that share a kanji with these
export async function neighbours(words: string[]): Promise<string[]> {
  const kanji = shuffle([...new Set(words.flatMap((w) => w.match(KANJI) ?? []))]).slice(0, 5);
  if (!kanji.length) return [];
  const { rows } = await (await getDictDB()).execute({
    sql: `SELECT word FROM entries WHERE pack='jmdict' AND common=1 AND (${kanji.map(() => "word LIKE ?").join(" OR ")})`,
    args: kanji.map((k) => `%${k}%`),
  });
  return rows.map((r) => String(r.word));
}
