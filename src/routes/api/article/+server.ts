import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { extractWords } from "#lib/server/article.ts";
import { getDB } from "#lib/server/db.ts";
import { hasDictionary, keyWords, lookup, saveCard } from "#lib/server/lookup.ts";
import { hasCard } from "#lib/server/study.ts";
import { breathe, MOST_WORDS, tooMany } from "#lib/server/pace.ts";

const MAX_CHARS = 20_000;

async function deckInfo(id: string) {
  const deck = (await getDB().execute({ sql: "SELECT language FROM decks WHERE id=?", args: [id] })).rows[0];
  return deck ? { id, language: String(deck.language) } : null;
}

// Step 1: list the words in a text that aren't in the deck yet, flagging those marked as known
export async function POST({ request }) {
  const { text, deck_id } = await readBody(request, { deck_id: "text" });
  if (typeof text !== "string" || !text.trim()) return json({ error: "Paste some text first" }, { status: 400 });
  if (text.length > MAX_CHARS) {
    return json({ error: `That's ${text.length.toLocaleString("en")} characters. The limit is ${MAX_CHARS.toLocaleString("en")}, so split it into parts.` }, { status: 413 });
  }
  const deck = await deckInfo(deck_id);
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  if (!(await hasDictionary(deck.language))) return json({ error: `No ${deck.language} dictionary installed` }, { status: 404 });

  const all = await extractWords(text, deck.language);
  const words = [];
  for (const [i, w] of all.entries()) {
    if (i % 20 === 0) await breathe();
    if (!(await hasCard(deck.id, { ...w, language: deck.language }))) words.push(w);
  }
  const known = new Set(
    (await getDB().execute({ sql: "SELECT word FROM known_words WHERE language=?", args: [deck.language] })).rows.map((r) => String(r.word)),
  );
  return json({ words: words.map((w) => ({ ...w, known: known.has(w.word) })), owned: all.length - words.length });
}

// Step 2: add the chosen words, each with the sentence it was found in as its first example
export async function PUT({ request }) {
  const { words, deck_id } = await readBody(request, { deck_id: "text", words: "list" });
  const deck = await deckInfo(deck_id);
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  if (!words.every((w: any) => typeof w?.word === "string")) return json({ error: "words are not valid" }, { status: 400 });
  if (words.length > MOST_WORDS) return json({ error: tooMany("words", words.length, MOST_WORDS) }, { status: 413 });
  let added = 0;
  for (const { word, entry_id, sentence } of words) {
    await breathe();
    const data = await lookup(word, deck.language, Number(entry_id) || undefined);
    if (!data || (await hasCard(deck.id, data))) continue;
    if (sentence) {
      data.examples = [sentence, ...data.examples.filter((e) => e.split("\n")[0] !== sentence)].slice(0, 2);
      data.words = await keyWords(data.examples.map((e) => e.split("\n")[0]), data.word, deck.language);
    }
    await saveCard(deck_id, data);
    added++;
  }
  return json({ added });
}
