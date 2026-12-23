import { json } from "@sveltejs/kit";
import { studyStats } from "#lib/server/study.ts";

export async function GET({ url }) {
  const deck_id = url.searchParams.get("deck_id");
  if (!deck_id) return json({ error: "deck_id required" }, { status: 400 });
  return json(await studyStats(deck_id));
}
