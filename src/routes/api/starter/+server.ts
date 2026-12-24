import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { randomUUID } from "node:crypto";
import { getDB } from "#lib/server/db.ts";
import { cardInsert, lookup } from "#lib/server/lookup.ts";
import { starters, starterWords } from "#lib/server/starter.ts";

// The ready-made decks a language has; none when its dictionary isn't installed or doesn't say enough
export async function GET({ url }) {
  return json(await starters(url.searchParams.get("language") ?? "Japanese"));
}

// Makes a deck with every word of one of them, most useful first, streaming progress
export async function POST({ request }) {
  const { level, language = "Japanese" } = await readBody(request, { level: "number", language: "text?" });
  const db = getDB();
  const starter = (await starters(language)).find((s) => s.level === level);
  if (!starter) return json({ error: `Update the ${language} dictionary first` }, { status: 404 });
  const { name } = starter;
  if ((await db.execute({ sql: "SELECT 1 FROM decks WHERE name=? AND deleted_at IS NULL", args: [name] })).rows.length) {
    return json({ error: `You already have the ${name} deck` }, { status: 409 });
  }
  const known = new Set((await db.execute({ sql: "SELECT word FROM known_words WHERE language=?", args: [language] })).rows.map((r) => r.word));

  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: object) => { if (open) controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`)); };
      try {
        send({ status: "progress", done: 0, total: starter.words });
        const words = await starterWords(language, starter.level);
        const id = randomUUID();
        const statements = [{ sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)", args: [id, name, language] as any[] }];
        const seen = new Set<string>();
        for (const [i, { id: entry, word }] of words.entries()) {
          const data = await lookup(word, language, entry);
          const key = `${data?.word} ${data?.reading}`; // 辛い is からい and つらい
          if (data && !known.has(data.word) && !seen.has(key)) {
            seen.add(key);
            statements.push(cardInsert(id, data));
          }
          if (i % 50 === 0) {
            send({ status: "progress", done: i, total: words.length });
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
