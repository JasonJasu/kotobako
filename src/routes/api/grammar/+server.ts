import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { randomUUID } from "node:crypto";
import { getDB } from "#lib/server/db.ts";
import { GRAMMAR, grammarCard } from "#lib/languages/japanese/server/grammar.ts";
import { cardInsert } from "#lib/server/lookup.ts";
import { annotate } from "#lib/languages/japanese/server/present.ts";

let points: Promise<any[]> | null = null;
const load = () => (points ??= Promise.all(GRAMMAR.map(async (p) => ({
  ...p,
  examples: await Promise.all(p.examples.map(async (e) => {
    let at = 0;
    const tokens = (await annotate(e.text)).map((t) => {
      const from = at;
      at += t.t.length;
      return { ...t, key: from < e.at + e.key.length && at > e.at };
    });
    return { tokens, en: e.en };
  })),
}))));

export async function GET({ url }) {
  const { rows } = await getDB().execute({ sql: "SELECT word FROM cards WHERE deck_id=? AND word_class='grammar'", args: [url.searchParams.get("deck_id") ?? ""] });
  const owned = new Set(rows.map((r) => r.word));
  return json((await load()).map((p) => ({ ...p, in_deck: owned.has(p.pattern) })));
}

// { pattern, deck_id } → one card; { level } → a new deck with the whole level
export async function POST({ request }) {
  const { pattern, deck_id, level } = await readBody(request, { pattern: "text?", deck_id: "text?" });
  const db = getDB();
  if (level) {
    const chosen = GRAMMAR.filter((p) => p.level === level);
    if (!chosen.length) return json({ error: "Unknown level" }, { status: 400 });
    const name = `Grammar N${level}`;
    if ((await db.execute({ sql: "SELECT 1 FROM decks WHERE name=? AND deleted_at IS NULL", args: [name] })).rows.length) {
      return json({ error: `You already have the ${name} deck` }, { status: 409 });
    }
    const id = randomUUID();
    await db.batch([
      { sql: "INSERT INTO decks (id, name, language) VALUES (?,?,'Japanese')", args: [id, name] },
      ...chosen.map((p) => cardInsert(id, grammarCard(p))),
    ], "write");
    return json({ id, added: chosen.length });
  }
  const point = GRAMMAR.find((p) => p.pattern === pattern);
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id ?? ""] })).rows[0];
  if (!point || deck?.language !== "Japanese") return json({ error: "Choose a Japanese deck first" }, { status: 400 });
  if (!(await db.execute({ sql: "SELECT 1 FROM cards WHERE deck_id=? AND word=?", args: [deck_id, pattern] })).rows.length) {
    await db.execute(cardInsert(deck_id, grammarCard(point)));
  }
  return json({ added: 1 });
}
