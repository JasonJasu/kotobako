import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { randomUUID } from "node:crypto";
import { getDB } from "#lib/server/db.ts";
import { getDictDB } from "#lib/server/dictionaries.ts";
import { cardInsert, lookup } from "#lib/server/lookup.ts";

// How many words each JLPT level has; empty when the installed dictionary doesn't know the levels
export async function GET() {
  const { rows } = await (await getDictDB()).execute("SELECT jlpt level, COUNT(*) words FROM entries WHERE jlpt IS NOT NULL GROUP BY jlpt ORDER BY jlpt DESC");
  return json(rows);
}

// Makes a deck with every word of a level, most useful first, streaming progress
export async function POST({ request }) {
  const { level } = await readBody(request, { level: "number" });
  const db = getDB();
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT id, word FROM entries WHERE jlpt=? ORDER BY common DESC, json_array_length(examples) DESC, id",
    args: [Number(level) || 0],
  });
  if (!rows.length) return json({ error: "Update the Japanese dictionary first" }, { status: 404 });
  const name = `JLPT N${level}`;
  if ((await db.execute({ sql: "SELECT 1 FROM decks WHERE name=? AND deleted_at IS NULL", args: [name] })).rows.length) {
    return json({ error: `You already have the ${name} deck` }, { status: 409 });
  }
  const known = new Set((await db.execute("SELECT word FROM known_words WHERE language='Japanese'")).rows.map((r) => r.word));

  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: object) => { if (open) controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`)); };
      try {
        const id = randomUUID();
        const statements = [{ sql: "INSERT INTO decks (id, name, language) VALUES (?,?,'Japanese')", args: [id, name] as any[] }];
        const seen = new Set<string>();
        for (const [i, row] of rows.entries()) {
          const data = await lookup(String(row.word), "Japanese", Number(row.id));
          const key = `${data?.word} ${data?.reading}`; // 辛い is からい and つらい
          if (data && !known.has(data.word) && !seen.has(key)) {
            seen.add(key);
            statements.push(cardInsert(id, data));
          }
          if (i % 50 === 0) {
            send({ status: "progress", done: i, total: rows.length });
            await new Promise((r) => setImmediate(r)); // let other requests through
          }
        }
        await db.batch(statements, "write"); // all or nothing
        send({ status: "complete", id, added: seen.size });
      } catch (e: any) {
        console.error("[starter]", e);
        send({ status: "error", error: e.message });
      }
      if (open) controller.close();
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}
