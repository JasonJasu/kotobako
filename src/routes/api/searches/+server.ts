import { json } from "@sveltejs/kit";
import { toHiragana } from "$lib/romaji";
import { getDB } from "$lib/server/db";

const KEEP = 500; // for each language
const AGAIN_AFTER = 3600; // going back to a word within the hour is still the same search

// ?language= → words looked up, latest first, and whether any deck has a card for each
export async function GET({ url }) {
  const language = url.searchParams.get("language") ?? "";
  const db = getDB();
  const { rows } = await db.execute({ sql: "SELECT * FROM searches WHERE language=? ORDER BY searched_at DESC, rowid DESC", args: [language] });
  const cards = new Map<string, (string | null)[]>();
  for (const c of (await db.execute({
    sql: "SELECT c.word, c.reading FROM cards c JOIN decks d ON d.id=c.deck_id WHERE d.deleted_at IS NULL AND c.language=?", args: [language],
  })).rows) cards.set(String(c.word), [...(cards.get(String(c.word)) ?? []), c.reading as string | null]);
  return json(rows.map((r) => ({
    ...r, has_card: !!cards.get(String(r.word))?.some((reading) => !reading || !r.reading || toHiragana(reading) === toHiragana(String(r.reading))),
  })));
}

// Remembers words that were looked up
export async function POST({ request }) {
  const { words } = await request.json();
  const text = (v: unknown) => typeof v === "string" && v.length <= 2000;
  if (!Array.isArray(words) || !words.length || words.length > 100
    || !words.every((w) => w && text(w.word) && w.word && text(w.language) && w.language && (w.reading == null || text(w.reading)) && (w.translation == null || text(w.translation)))) {
    return json({ error: "words required" }, { status: 400 });
  }
  const now = Math.floor(Date.now() / 1000);
  await getDB().batch([
    ...words.map((w) => ({
      sql: `INSERT INTO searches (language, word, reading, translation, entry_id, times, searched_at) VALUES (?,?,?,?,?,1,?)
            ON CONFLICT (language, word, reading) DO UPDATE SET translation=excluded.translation, entry_id=excluded.entry_id,
              times=times+(excluded.searched_at-searched_at>=${AGAIN_AFTER}), searched_at=excluded.searched_at`,
      args: [w.language, w.word, w.reading ?? "", w.translation ?? "", Number.isInteger(w.entry_id) ? w.entry_id : null, now],
    })),
    ...[...new Set<string>(words.map((w) => w.language))].map((language) => ({
      sql: "DELETE FROM searches WHERE language=? AND rowid NOT IN (SELECT rowid FROM searches WHERE language=? ORDER BY searched_at DESC, rowid DESC LIMIT ?)",
      args: [language, language, KEEP],
    })),
  ], "write");
  return json({ ok: true });
}

// ?language= clears the list; with &word= and &reading= it forgets one word
export async function DELETE({ url }) {
  const language = url.searchParams.get("language");
  if (!language) return json({ error: "language required" }, { status: 400 });
  const word = url.searchParams.get("word");
  await getDB().execute(word
    ? { sql: "DELETE FROM searches WHERE language=? AND word=? AND reading=?", args: [language, word, url.searchParams.get("reading") ?? ""] }
    : { sql: "DELETE FROM searches WHERE language=?", args: [language] });
  return json({ ok: true });
}
