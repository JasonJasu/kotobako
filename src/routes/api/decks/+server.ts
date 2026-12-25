import { readBody } from "#lib/server/body.ts";
import { LANGUAGES } from "#lib/languages/index.ts";
import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";
import { randomUUID } from "node:crypto";

export async function GET() {
  return json((await getDB().execute("SELECT * FROM decks WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC")).rows);
}

export async function POST({ request }) {
  const { name, language = "Japanese" } = await readBody(request, { language: "text?" });
  if (typeof name !== "string" || !name.trim()) return json({ error: "Give the deck a name" }, { status: 400 });
  if (!LANGUAGES.includes(language)) return json({ error: "Kotobako doesn't know that language" }, { status: 400 });
  const id = randomUUID();
  await getDB().execute({ sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)", args: [id, name.trim(), language] });
  return json({ id, name: name.trim(), language });
}

export async function PATCH({ request }) {
  const { id, name, language } = await readBody(request, { id: "text", name: "text?", language: "text?" });
  if (name != null && !name.trim()) return json({ error: "Give the deck a name" }, { status: 400 });
  if (language != null && !LANGUAGES.includes(language)) return json({ error: "Kotobako doesn't know that language" }, { status: 400 });
  await getDB().execute({
    sql: "UPDATE decks SET name=COALESCE(?,name), language=COALESCE(?,language) WHERE id=?",
    args: [name ?? null, language ?? null, id],
  });
  return json({ ok: true });
}

// Moves the deck to the trash; its cards and history are kept until it's removed from there
export async function DELETE({ url }) {
  const id = url.searchParams.get("id");
  if (!id) return json({ error: "id required" }, { status: 400 });
  await getDB().execute({ sql: "UPDATE decks SET deleted_at=unixepoch() WHERE id=?", args: [id] });
  return json({ ok: true });
}
