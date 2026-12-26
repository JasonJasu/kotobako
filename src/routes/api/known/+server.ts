import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";
import { MOST_WORDS, tooMany } from "#lib/server/pace.ts";

// Mark words as known (or not) in the deck's language, so article import can hide them
export async function POST({ request }) {
  const { words, deck_id, known } = await readBody(request, { deck_id: "text" });
  if (!Array.isArray(words) || !words.every((w) => typeof w === "string" && w)) {
    return json({ error: "words required" }, { status: 400 });
  }
  if (words.length > MOST_WORDS) return json({ error: tooMany("words", words.length, MOST_WORDS) }, { status: 413 });
  const db = getDB();
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  const sql = known
    ? "INSERT OR IGNORE INTO known_words (word, language) VALUES (?,?)"
    : "DELETE FROM known_words WHERE word=? AND language=?";
  if (words.length) await db.batch(words.map((w) => ({ sql, args: [w, deck.language] })), "write");
  return json({ ok: true });
}
