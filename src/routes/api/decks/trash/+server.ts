import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";

export async function GET() {
  const { rows } = await getDB().execute(
    `SELECT d.*, (SELECT COUNT(*) FROM cards c WHERE c.deck_id=d.id) cards FROM decks d WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC`);
  return json(rows);
}

// Restore a deck
export async function POST({ request }) {
  const { id } = await readBody(request, { id: "text" });
  await getDB().execute({ sql: "UPDATE decks SET deleted_at=NULL WHERE id=?", args: [id] });
  return json({ ok: true });
}

// Delete a trashed deck for good
export async function DELETE({ url }) {
  const db = getDB();
  const id = url.searchParams.get("id") ?? "";
  const deck = (await db.execute({ sql: "SELECT 1 FROM decks WHERE id=? AND deleted_at IS NOT NULL", args: [id] })).rows[0];
  if (!deck) return json({ error: "That deck isn't in the trash" }, { status: 404 });
  await db.batch([
    { sql: "DELETE FROM reviews WHERE deck_id=?", args: [id] },
    { sql: "DELETE FROM deleted_cards WHERE deck_id=?", args: [id] },
    { sql: "DELETE FROM cards WHERE deck_id=?", args: [id] },
    { sql: "DELETE FROM decks WHERE id=?", args: [id] },
  ], "write");
  return json({ ok: true });
}
