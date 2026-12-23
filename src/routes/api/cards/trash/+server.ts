import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";
import { deleteForever, restoreCard } from "#lib/server/trash.ts";

export async function GET() {
  const { rows } = await getDB().execute(
    `SELECT t.id, t.word, t.data, d.name deck FROM deleted_cards t JOIN decks d ON d.id=t.deck_id
     WHERE d.deleted_at IS NULL ORDER BY t.deleted_at DESC, t.rowid DESC`);
  return json(rows.map(({ data, ...r }) => ({ ...r, meaning: JSON.parse(String(data)).translation ?? "" })));
}

export async function POST({ request }) {
  const error = await restoreCard((await readBody(request, { id: "text" })).id);
  return error ? json({ error }, { status: 409 }) : json({ ok: true });
}

// ?id= → one card, otherwise empties the trash
export async function DELETE({ url }) {
  await deleteForever(url.searchParams.get("id"));
  return json({ ok: true });
}
