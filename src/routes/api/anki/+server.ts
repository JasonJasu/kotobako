import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { FIELDS, toAnki, type AnkiCard } from "#lib/anki.ts";
import { toHiragana } from "#lib/languages/japanese/romaji.ts";
import { getDB } from "#lib/server/db.ts";
import { lookup, saveCard } from "#lib/server/lookup.ts";
import { findCard, parseCard } from "#lib/server/study.ts";
import { breathe, MOST_CARDS, tooMany } from "#lib/server/pace.ts";

export async function GET({ url }) {
  const db = getDB();
  const id = url.searchParams.get("deck_id") ?? "";
  const deck = (await db.execute({ sql: "SELECT name FROM decks WHERE id=?", args: [id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  const { rows } = await db.execute({ sql: "SELECT * FROM cards WHERE deck_id=? ORDER BY created_at, rowid", args: [id] });
  return new Response(toAnki(rows.map(parseCard)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="kotobako.txt"; filename*=UTF-8''${encodeURIComponent(String(deck.name))}.txt`,
    },
  });
}

// Adds cards from an Anki file. Anything the file leaves out is filled in from the dictionary.
export async function POST({ request }) {
  const { deck_id, cards } = (await readBody(request, { deck_id: "text", cards: "list" })) as { deck_id: string; cards: AnkiCard[] };
  const db = getDB();
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  const valid = Array.isArray(cards) && cards.every((c) => c?.word && FIELDS.every((f) => c[f] === undefined || typeof c[f] === "string"));
  if (!valid) return json({ error: "No usable cards in this file" }, { status: 400 });

  if (cards.length > MOST_CARDS) return json({ error: tooMany("cards", cards.length, MOST_CARDS) }, { status: 413 });

  const language = String(deck.language);
  let added = 0;
  for (const c of cards) {
    await breathe();
    const word = c.word!.trim();
    const reading = c.reading?.trim() || null;
    if (!word || (await findCard(deck_id, word, reading))) continue;
    let found = await lookup(word, language);
    // The entry read the way the file says, not just the most common one
    const other = reading && found?.reading && toHiragana(found.reading) !== toHiragana(reading)
      ? found.others.find((o) => o.reading && toHiragana(o.reading) === toHiragana(reading)) : null;
    if (other) found = await lookup(word, language, other.entry_id);
    const known = found?.word === word ? found : null;
    await saveCard(deck_id, {
      word, language,
      reading: reading || known?.reading || null,
      meaning: c.meaning || known?.meaning || "",
      translation: c.translation || (c.meaning ? "" : known?.translation) || "",
      examples: c.example ? c.example.split("\n\n").filter(Boolean) : (known?.examples ?? []),
      words: known?.words ?? [],
      difficulty_hint: known?.difficulty_hint ?? "intermediate",
      frequency_hint: known?.frequency_hint ?? "sometimes",
      word_class: known?.word_class ?? "other",
      notes: c.notes,
    });
    added++;
  }
  return json({ added, skipped: cards.length - added });
}
