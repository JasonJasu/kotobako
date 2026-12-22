import { json } from "@sveltejs/kit";
import { getDB } from "$lib/server/db";
import { randomUUID } from "crypto";

const LANG_NAMES: Record<string, string> = {
  Japanese: "日本語",
  Korean: "한국어",
  Chinese: "中文",
  French: "Français",
  Spanish: "Español",
  Russian: "Русский",
  English: "English",
};

export async function GET() {
  return json(
    (await getDB().execute("SELECT * FROM decks ORDER BY created_at DESC"))
      .rows,
  );
}

export async function POST({ request }) {
  const db = getDB();
  const { name, language = "Japanese", auto } = await request.json();

  // auto=true: find or create a deck for this language
  if (auto) {
    const existing = await db.execute({
      sql: "SELECT * FROM decks WHERE language=? LIMIT 1",
      args: [language],
    });
    if (existing.rows.length) return json(existing.rows[0]);
    const id = randomUUID();
    const autoName = LANG_NAMES[language] ?? language;
    await db.execute({
      sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)",
      args: [id, autoName, language],
    });
    return json({ id, name: autoName, language });
  }

  const id = randomUUID();
  await db.execute({
    sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)",
    args: [id, name, language],
  });
  return json({ id, name, language });
}

export async function PATCH({ request }) {
  const db = getDB();
  const { id, name, language } = await request.json();
  if (!id) return json({ error: "id required" }, { status: 400 });
  const sets: string[] = [];
  const args: any[] = [];
  if (name !== undefined) {
    sets.push("name=?");
    args.push(name);
  }
  if (language !== undefined) {
    sets.push("language=?");
    args.push(language);
  }
  if (sets.length)
    await db.execute({
      sql: `UPDATE decks SET ${sets.join(",")} WHERE id=?`,
      args: [...args, id],
    });
  return json({ ok: true });
}

export async function DELETE({ url }) {
  const id = url.searchParams.get("id");
  if (!id) return json({ error: "id required" }, { status: 400 });
  const db = getDB();
  await db.execute({ sql: "DELETE FROM cards WHERE deck_id=?", args: [id] });
  await db.execute({ sql: "DELETE FROM decks WHERE id=?", args: [id] });
  return json({ deleted: true });
}
