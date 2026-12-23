import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";

// When a card was added and every answer given to it, latest first
export async function GET({ params }) {
  const db = getDB();
  const card = (await db.execute({ sql: "SELECT created_at FROM cards WHERE id=?", args: [params.id] })).rows[0];
  if (!card) return json({ error: "Card not found" }, { status: 404 });
  const { rows } = await db.execute({
    sql: "SELECT reviewed_at, quality, practice FROM reviews WHERE card_id=? ORDER BY reviewed_at DESC, rowid DESC", args: [params.id],
  });
  return json({ added: card.created_at, reviews: rows });
}
