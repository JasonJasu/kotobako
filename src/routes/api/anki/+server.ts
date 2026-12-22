import { json } from "@sveltejs/kit";
import { FIELDS, toAnki, type AnkiCard } from "$lib/anki";
import { getDB } from "$lib/server/db";
import { lookup, saveCard } from "$lib/server/lookup";
import { parseCard } from "$lib/server/study";

export async function GET({ url }) {
  const db = getDB();
  const id = url.searchParams.get("deck_id") ?? "";
  const deck = (await db.execute({ sql: "SELECT name FROM decks WHERE id=?", args: [id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  const { rows } = await db.execute({ sql: "SELECT * FROM cards WHERE deck_id=? ORDER BY created_at, rowid", args: [id] });
  return new Response(toAnki(rows.map(parseCard)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="kotoba.txt"; filename*=UTF-8''${encodeURIComponent(String(deck.name))}.txt`,
    },
  });
}

// Adds cards from an Anki file. Anything the file leaves out is filled in from the dictionary.
export async function POST({ request }) {
  const { deck_id, cards } = (await request.json()) as { deck_id: string; cards: AnkiCard[] };
  const db = getDB();
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  const valid = Array.isArray(cards) && cards.every((c) => c?.word && FIELDS.every((f) => c[f] === undefined || typeof c[f] === "string"));
  if (!valid) return json({ error: "No usable cards in this file" }, { status: 400 });

  const language = String(deck.language);
  const owned = new Set((await db.execute({ sql: "SELECT word FROM cards WHERE deck_id=?", args: [deck_id] })).rows.map((r) => r.word));
  let added = 0;
  for (const c of cards) {
    const word = c.word!.trim();
    if (!word || owned.has(word)) continue;
    const found = await lookup(word, language);
    const known = found?.word === word ? found : null;
    await saveCard(deck_id, {
      word, language,
      reading: c.reading || known?.reading || null,
      meaning: c.meaning || known?.meaning || "",
      translation: c.translation || (c.meaning ? "" : known?.translation) || "",
      examples: c.example ? c.example.split("\n\n").filter(Boolean) : (known?.examples ?? []),
      words: known?.words ?? [],
      difficulty_hint: known?.difficulty_hint ?? "intermediate",
      frequency_hint: known?.frequency_hint ?? "sometimes",
      word_class: known?.word_class ?? "other",
    });
    owned.add(word);
    added++;
  }
  return json({ added, skipped: cards.length - added });
}
