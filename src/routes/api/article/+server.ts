import { json } from "@sveltejs/kit";
import { extractWords } from "$lib/server/article";
import { getDB } from "$lib/server/db";
import { hasDictionary, keyWords, lookup, saveCard } from "$lib/server/lookup";

const MAX_CHARS = 20_000;

async function deckInfo(deck_id: string) {
  const db = getDB();
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] })).rows[0];
  if (!deck) return null;
  const rows = (await db.execute({ sql: "SELECT word FROM cards WHERE deck_id=?", args: [deck_id] })).rows;
  return { language: String(deck.language), owned: new Set(rows.map((r) => String(r.word))) };
}

// Step 1: list the words in a text that aren't in the deck yet, flagging those marked as known
export async function POST({ request }) {
  const { text, deck_id } = await request.json();
  if (typeof text !== "string" || !text.trim()) return json({ error: "Paste some text first" }, { status: 400 });
  if (text.length > MAX_CHARS) {
    return json({ error: `That's ${text.length.toLocaleString("en")} characters. The limit is ${MAX_CHARS.toLocaleString("en")}, so split it into parts.` }, { status: 413 });
  }
  const deck = await deckInfo(deck_id);
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  if (!(await hasDictionary(deck.language))) return json({ error: `No ${deck.language} dictionary installed` }, { status: 404 });

  const all = await extractWords(text, deck.language);
  const words = all.filter((w) => !deck.owned.has(w.word));
  const known = new Set(
    (await getDB().execute({ sql: "SELECT word FROM known_words WHERE language=?", args: [deck.language] })).rows.map((r) => String(r.word)),
  );
  return json({ words: words.map((w) => ({ ...w, known: known.has(w.word) })), owned: all.length - words.length });
}

// Step 2: add the chosen words, each with the sentence it was found in as its first example
export async function PUT({ request }) {
  const { words, deck_id } = await request.json();
  const deck = await deckInfo(deck_id);
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  let added = 0;
  for (const { word, entry_id, sentence } of words) {
    const data = await lookup(word, deck.language, entry_id);
    if (!data || deck.owned.has(data.word)) continue;
    if (sentence) {
      data.examples = [sentence, ...data.examples.filter((e) => e.split("\n")[0] !== sentence)].slice(0, 2);
      data.words = await keyWords(data.examples.map((e) => e.split("\n")[0]), data.word, deck.language);
    }
    await saveCard(deck_id, data);
    deck.owned.add(data.word);
    added++;
  }
  return json({ added });
}
