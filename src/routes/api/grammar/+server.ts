import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { randomUUID } from "node:crypto";
import { getDB } from "#lib/server/db.ts";
import { grammarCard, type GrammarPoint } from "#lib/languages/grammar.ts";
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { cardInsert } from "#lib/server/lookup.ts";

// The points of a language, with their examples ready to show
const loaded = new Map<string, Promise<any[]>>();
function load(lang: string) {
  const { grammar = [], annotate } = rules(lang);
  if (!loaded.has(lang)) loaded.set(lang, Promise.all(grammar.map(async (p) => ({
    ...p,
    examples: await Promise.all(p.examples.map(async (e) => {
      let at = 0;
      const plain = [e.text.slice(0, e.at), e.key, e.text.slice(e.at + e.key.length)].filter(Boolean).map((t) => ({ t, click: false }));
      const tokens = (annotate ? await annotate(e.text) : plain).map((t) => {
        const from = at;
        at += t.t.length;
        return { ...t, key: from < e.at + e.key.length && at > e.at };
      });
      return { tokens, en: e.en };
    })),
  }))));
  return loaded.get(lang)!;
}

async function deckLanguage(id: string | null | undefined): Promise<string | undefined> {
  const row = (await getDB().execute({ sql: "SELECT language FROM decks WHERE id=?", args: [id ?? ""] })).rows[0];
  return row && String(row.language);
}
const card = (p: GrammarPoint, lang: string) => grammarCard(p, lang, p.level === language(lang).grammarLevels?.[0][0]);

// The grammar of the deck's language, or Japanese when there is none for it
export async function GET({ url }) {
  const deck = url.searchParams.get("deck_id"), own = await deckLanguage(deck);
  const lang = own && rules(own).grammar ? own : "Japanese";
  const { rows } = await getDB().execute({ sql: "SELECT word FROM cards WHERE deck_id=? AND language=? AND word_class='grammar'", args: [deck ?? "", lang] });
  const owned = new Set(rows.map((r) => r.word));
  return json((await load(lang)).map((p) => ({ ...p, in_deck: owned.has(p.pattern) })));
}

// { pattern, deck_id } → one card; { level, language } → a new deck with the whole level
export async function POST({ request }) {
  const { pattern, deck_id, level, language: wanted = "Japanese" } = await readBody(request, { pattern: "text?", deck_id: "text?", language: "text?" });
  const db = getDB();
  if (level) {
    const chosen = rules(wanted).grammar?.filter((p) => p.level === level);
    const label = language(wanted).grammarLevels?.find(([l]) => l === level)?.[1];
    if (!chosen?.length) return json({ error: "Unknown level" }, { status: 400 });
    const name = wanted === "Japanese" ? `Grammar ${label}` : `${wanted} grammar ${label}`;
    if ((await db.execute({ sql: "SELECT 1 FROM decks WHERE name=? AND deleted_at IS NULL", args: [name] })).rows.length) {
      return json({ error: `You already have the ${name} deck` }, { status: 409 });
    }
    const id = randomUUID();
    await db.batch([
      { sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)", args: [id, name, wanted] },
      ...chosen.map((p) => cardInsert(id, card(p, wanted))),
    ], "write");
    return json({ id, added: chosen.length });
  }
  const lang = await deckLanguage(deck_id);
  const point = lang && rules(lang).grammar?.find((p) => p.pattern === pattern);
  if (!deck_id || !point) return json({ error: "Choose a deck in the same language first" }, { status: 400 });
  if (!(await db.execute({ sql: "SELECT 1 FROM cards WHERE deck_id=? AND word=? AND word_class='grammar'", args: [deck_id, point.pattern] })).rows.length) {
    await db.execute(cardInsert(deck_id, card(point, lang)));
  }
  return json({ added: 1 });
}
