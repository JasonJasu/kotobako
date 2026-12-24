import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { AGAIN, EASY, GOOD, HARD, startingEase } from "#lib/srs.ts";
import { getDB } from "#lib/server/db.ts";
import { kanjiHint } from "#lib/server/lookup.ts";
import { dayStart, reviewCard } from "#lib/server/study.ts";

// Column names can't be bound as SQL parameters, so PATCH only accepts these.
const MODES = ["flip", "reverse", "cloze", "type", "listen"];
const EDITABLE = new Set(["word", "reading", "meaning", "translation", "examples", "notes"]);

export async function POST({ params, url, request }) {
  const db = getDB();
  const action = url.searchParams.get("action");

  if (action === "review") {
    const { quality, practice, mode } = await readBody(request);
    if (![AGAIN, HARD, GOOD, EASY].includes(quality)) return json({ error: "Invalid grade" }, { status: 400 });
    const result = await reviewCard(params.id, quality, practice === true, MODES.includes(mode) ? mode : null);
    return result ? json(result) : json({ error: "Card not found" }, { status: 404 });
  }

  const card = (await db.execute({ sql: "SELECT * FROM cards WHERE id=?", args: [params.id] })).rows[0];
  if (!card) return json({ error: "Card not found" }, { status: 404 });

  if (action === "hint") {
    return json({ hint: card.language === "Japanese" ? await kanjiHint(String(card.word)) : null });
  }
  if (action === "mark-forgotten") {
    await db.execute({
      sql: "UPDATE cards SET interval=1, ease_factor=?, repetitions=0, learning=0, due_date=?, last_quality=0 WHERE id=?",
      args: [startingEase(String(card.difficulty_hint)), dayStart(1), params.id],
    });
    return json({ ok: true });
  }
  return json({ error: "Unknown action" }, { status: 400 });
}

export async function PATCH({ params, request }) {
  const body = await readBody(request);
  const sets: string[] = [];
  const args: string[] = [];
  for (const [key, value] of Object.entries(body)) {
    if (!EDITABLE.has(key)) return json({ error: "Unknown or read-only field" }, { status: 400 });
    const isExamples = key === "examples";
    const valid = isExamples ? Array.isArray(value) && value.every((v) => typeof v === "string") : typeof value === "string";
    if (!valid || (key === "word" && !(value as string).trim())) return json({ error: `Invalid ${key}` }, { status: 400 });
    sets.push(`${key}=?`);
    args.push(isExamples ? JSON.stringify(value) : (value as string));
  }
  if (sets.length) await getDB().execute({ sql: `UPDATE cards SET ${sets.join(", ")} WHERE id=?`, args: [...args, params.id] });
  return json({ ok: true });
}
