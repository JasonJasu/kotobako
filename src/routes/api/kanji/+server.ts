import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";
import { getDictDB } from "#lib/server/dict-db.ts";
import { kanjiInfo } from "#lib/languages/japanese/server/kanji.ts";

// ?char=食&deck_id= → one kanji, the words that use it and which of them the deck has; ?deck_id= → every kanji in a deck
export async function GET({ url }) {
  const char = url.searchParams.get("char");
  if (!char) {
    const { rows } = await getDB().execute({
      sql: "SELECT word FROM cards WHERE deck_id=? AND language='Japanese' ORDER BY created_at, rowid", args: [url.searchParams.get("deck_id") ?? ""],
    });
    const counts = new Map<string, number>();
    for (const r of rows) for (const c of new Set(String(r.word).match(/\p{Script=Han}/gu) ?? [])) counts.set(c, (counts.get(c) ?? 0) + 1);
    const info = await kanjiInfo([...counts.keys()].join(""));
    return json(info.map((k) => ({ literal: k.literal, meanings: k.meanings, words: counts.get(k.literal) })));
  }

  const [kanji] = await kanjiInfo(char);
  if (!kanji) return json({ error: "Not in the kanji dictionary" }, { status: 404 });
  const like = `%${kanji.literal}%`;
  const words = (await (await getDictDB()).execute({
    sql: `SELECT e.id, e.word, e.senses, e.jlpt, (SELECT reading FROM forms f WHERE f.language='Japanese' AND f.form=e.word AND f.entry_id=e.id LIMIT 1) reading
          FROM entries e WHERE pack='jmdict' AND common=1 AND word LIKE ? ORDER BY jlpt IS NULL, jlpt DESC, json_array_length(examples) DESC LIMIT 24`,
    args: [like],
  })).rows.map((w) => ({ id: w.id, word: w.word, reading: w.reading, jlpt: w.jlpt, translation: JSON.parse(String(w.senses))[0] }));
  const cards = (await getDB().execute({
    sql: "SELECT word FROM cards WHERE deck_id=? AND language='Japanese' AND word LIKE ?", args: [url.searchParams.get("deck_id") ?? "", like],
  })).rows.map((r) => r.word);
  return json({ ...kanji, words: words.map((w) => ({ ...w, in_deck: cards.includes(w.word) })) });
}
