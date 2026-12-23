import { json } from "@sveltejs/kit";
import { studyDay } from "#lib/server/progress.ts";

// ?day=2026-12-23&deck_id= → what was studied and looked up that day
export async function GET({ url }) {
  const day = url.searchParams.get("day") ?? "";
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return json({ error: "day required" }, { status: 400 });
  return json(await studyDay(day, url.searchParams.get("deck_id")));
}
