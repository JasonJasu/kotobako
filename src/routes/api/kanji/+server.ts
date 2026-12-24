import { json } from "@sveltejs/kit";
import { levelName } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { getDB } from "#lib/server/db.ts";
import { levelOf } from "#lib/server/levels.ts";

// ?char=食&deck_id= → one character, the words that use it and which of them the deck has; ?deck_id= → every character in a deck
export async function GET({ url }) {
  const db = getDB(), deckId = url.searchParams.get("deck_id") ?? "", char = url.searchParams.get("char");
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deckId] })).rows[0];
  const own = String(deck?.language), language = rules(own).characters ? own : "Japanese";
  const { info, words } = rules(language).characters!;
  if (!char) {
    const { rows } = await db.execute({ sql: "SELECT word FROM cards WHERE deck_id=? AND language=? ORDER BY created_at, rowid", args: [deckId, language] });
    const counts = new Map<string, number>();
    for (const r of rows) for (const c of new Set(String(r.word).match(/\p{Script=Han}/gu) ?? [])) counts.set(c, (counts.get(c) ?? 0) + 1);
    return json((await info([...counts.keys()].join(""))).map((k) => ({ literal: k.literal, meanings: k.meanings, words: counts.get(k.literal) })));
  }

  const [found] = await info(char);
  if (!found) return json({ error: `Not in the ${language} dictionary` }, { status: 404 });
  const cards = (await db.execute({
    sql: "SELECT word FROM cards WHERE deck_id=? AND language=? AND word LIKE ?", args: [deckId, language, `%${found.literal}%`],
  })).rows.map((r) => r.word);
  const listed = await Promise.all((await words(found.literal)).map(async (w) => ({ ...w, level: levelName(language, await levelOf(w.word, language, w.level)), in_deck: cards.includes(w.word) })));
  return json({ ...found, language, words: listed });
}
