import { getDictDB } from "#lib/server/dict-db.ts";
import { toHiragana } from "../romaji";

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
