import { json } from "@sveltejs/kit";
import { toHiragana } from "$lib/romaji";
import { getDB } from "$lib/server/db";
import { dayStart } from "$lib/server/study";

// ?language= → the search history, latest first; &since= seconds, &unsaved=1 for words without a card, &limit=
export async function GET({ url }) {
  const language = url.searchParams.get("language") ?? "";
  const since = Number(url.searchParams.get("since")) || 0;
  const limit = Math.max(1, Number(url.searchParams.get("limit")) || 100);
  const db = getDB();
  const { rows } = await db.execute({ sql: "SELECT * FROM searches WHERE language=? ORDER BY searched_at DESC, id DESC", args: [language] });
  const key = (r: any) => `${r.word}/${r.reading}`;
  const days = new Map<string, number>(); // a word is listed once a day
  for (const r of rows) days.set(key(r), (days.get(key(r)) ?? 0) + 1);
  const cards = new Map<string, (string | null)[]>();
  for (const c of (await db.execute({
    sql: "SELECT c.word, c.reading FROM cards c JOIN decks d ON d.id=c.deck_id WHERE d.deleted_at IS NULL AND c.language=?", args: [language],
  })).rows) cards.set(String(c.word), [...(cards.get(String(c.word)) ?? []), c.reading as string | null]);
  const listed = rows.filter((r) => Number(r.searched_at) >= since).map((r) => ({
    ...r, days: days.get(key(r)),
    has_card: !!cards.get(String(r.word))?.some((reading) => !reading || !r.reading || toHiragana(reading) === toHiragana(String(r.reading))),
  })).filter((r) => !r.has_card || !url.searchParams.get("unsaved"));
  return json({ total: listed.length, searches: listed.slice(0, limit), any: rows.length > 0 });
}

// Remembers words that were looked up. Looking one up again the same day moves it to the new time.
export async function POST({ request }) {
  const { words } = await request.json();
  const text = (v: unknown) => typeof v === "string" && v.length <= 2000;
  if (!Array.isArray(words) || !words.length || words.length > 100
    || !words.every((w) => w && text(w.word) && w.word && text(w.language) && w.language && (w.reading == null || text(w.reading)) && (w.translation == null || text(w.translation)))) {
    return json({ error: "words required" }, { status: 400 });
  }
  const now = Math.floor(Date.now() / 1000);
  await getDB().batch(words.flatMap((w) => [
    { sql: "DELETE FROM searches WHERE language=? AND word=? AND reading=? AND searched_at>=?", args: [w.language, w.word, w.reading ?? "", dayStart()] },
    {
      sql: "INSERT INTO searches (language, word, reading, translation, entry_id, searched_at) VALUES (?,?,?,?,?,?)",
      args: [w.language, w.word, w.reading ?? "", w.translation ?? "", Number.isInteger(w.entry_id) ? w.entry_id : null, now],
    },
  ]), "write");
  return json({ ok: true });
}

// ?id= removes one search; ?language= clears that language's history, or only what came after &since=
export async function DELETE({ url }) {
  const id = url.searchParams.get("id");
  const language = url.searchParams.get("language");
  if (!id && !language) return json({ error: "id or language required" }, { status: 400 });
  await getDB().execute(id
    ? { sql: "DELETE FROM searches WHERE id=?", args: [id] }
    : { sql: "DELETE FROM searches WHERE language=? AND searched_at>=?", args: [language, Number(url.searchParams.get("since")) || 0] });
  return json({ ok: true });
}
