import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { present } from "#lib/server/present.ts";
import { getDB } from "#lib/server/db.ts";
import { discover, hasDictionary, saveCard } from "#lib/server/lookup.ts";

export async function POST({ request }) {
  const { deck_id, language } = await readBody(request, { deck_id: "text", language: "text?" });
  const db = getDB();
  const rows = (await db.execute({ sql: "SELECT word, language, words FROM cards WHERE deck_id=?", args: [deck_id] })).rows as any[];
  if (!rows.length) return json({ error: "No words in deck yet" }, { status: 400 });

  const lang = language ?? rows[0].language;
  if (!(await hasDictionary(lang))) return json({ error: `No ${lang} dictionary installed` }, { status: 404 });
  const cards = rows.filter((r) => r.language === lang).map((r) => ({ word: r.word, words: JSON.parse(r.words || "[]") }));
  const known = (await db.execute({ sql: "SELECT word FROM known_words WHERE language=?", args: [lang] })).rows.map((r) => String(r.word));
  const data = await discover(cards, lang, known);
  if (!data) return json({ error: "No related words found, add a few more words first" }, { status: 404 });

  const id = await saveCard(deck_id, data, true);
  const row = (await db.execute({ sql: "SELECT * FROM cards WHERE id=?", args: [id] })).rows[0];
  return json(await present({ ...(row as any), examples: data.examples, words: data.words }));
}
