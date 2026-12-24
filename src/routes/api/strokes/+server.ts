import { json } from "@sveltejs/kit";
import { getDictDB } from "#lib/server/dict-db.ts";
import { rules } from "#lib/languages/server.ts";

// ?char=食&lang=Japanese → its strokes in writing order, on a 109 × 109 square
export async function GET({ url }) {
  const db = await getDictDB(), lang = url.searchParams.get("lang") ?? "";
  const row = (await db.execute({ sql: "SELECT paths FROM strokes WHERE language=? AND literal=?", args: [lang, url.searchParams.get("char") ?? ""] })).rows[0];
  if (row) return json(JSON.parse(String(row.paths)));
  const pack = rules(lang).packs.find((p) => p.strokes);
  const installed = !pack || (await db.execute({ sql: "SELECT 1 FROM packs WHERE id=?", args: [pack.id] })).rows.length > 0;
  return json({ error: installed ? "No stroke order for this character" : `To see how it's written, install ${pack.name} under Dictionary → Dictionaries.` }, { status: 404 });
}
