import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { getDB } from "#lib/server/db.ts";
import { readValue } from "#lib/server/settings.ts";

const KINDS = ["time", "listen", "kanji", "missed"];
const PAGES = ["study", "dictionary", "kanji", "grammar"];

// Totals, for Settings
export async function GET() {
  const { rows } = await getDB().execute("SELECT kind, SUM(times) times, SUM(seconds) seconds, MIN(day) since FROM activity GROUP BY kind");
  const of = (kind: string) => rows.find((r) => r.kind === kind);
  return json({
    since: rows.map((r) => String(r.since)).sort()[0] ?? null,
    seconds: Number(of("time")?.seconds ?? 0),
    listened: Number(of("listen")?.times ?? 0), kanji: Number(of("kanji")?.times ?? 0), missed: Number(of("missed")?.times ?? 0),
  });
}

// Adds to the day's totals
export async function POST({ request }) {
  const { events } = await readBody(request);
  const valid = (e: any) => KINDS.includes(e?.kind) && typeof e.detail === "string" && !!e.detail.trim() && e.detail.length <= 200
    && (e.language === undefined || (typeof e.language === "string" && e.language.length <= 40))
    && (e.kind === "time" ? PAGES.includes(e.detail) && Number.isInteger(e.seconds) && e.seconds > 0 && e.seconds <= 600 : e.seconds === undefined);
  if (!Array.isArray(events) || !events.length || events.length > 100 || !events.every(valid)) return json({ error: "Invalid activity" }, { status: 400 });
  if ((await readValue("record_activity")) === false) return json({ recorded: 0 });
  const day = new Date().toLocaleDateString("sv");
  await getDB().batch(events.map((e: any) => ({
    sql: `INSERT INTO activity (day, kind, detail, language, times, seconds) VALUES (?,?,?,?,1,?)
          ON CONFLICT (day, kind, detail, language) DO UPDATE SET times=times+1, seconds=seconds+excluded.seconds`,
    args: [day, e.kind, e.detail.trim(), e.language ?? "", e.seconds ?? 0],
  })), "write");
  return json({ recorded: events.length });
}

// Deletes the whole record. Answers stay, because the schedule and Progress need them, but no longer say which mode was used.
export async function DELETE() {
  await getDB().batch(["DELETE FROM activity", "UPDATE reviews SET mode=NULL"], "write");
  return json({ ok: true });
}
