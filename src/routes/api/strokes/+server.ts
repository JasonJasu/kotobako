import { json } from "@sveltejs/kit";
import { getDictDB } from "#lib/server/dictionaries.ts";

// ?char=食 → the path of each stroke, in writing order, on a 109 × 109 square
export async function GET({ url }) {
  const db = await getDictDB();
  const row = (await db.execute({ sql: "SELECT paths FROM strokes WHERE literal=?", args: [url.searchParams.get("char") ?? ""] })).rows[0];
  if (row) return json(JSON.parse(String(row.paths)));
  const installed = (await db.execute("SELECT 1 FROM strokes LIMIT 1")).rows.length > 0;
  return json({ error: installed ? "No stroke order for this character" : "To see how it's written, install Stroke order + kanji parts under Dictionary → Dictionaries." }, { status: 404 });
}
