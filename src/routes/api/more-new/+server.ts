import { json } from "@sveltejs/kit";
import { allowMoreNew } from "$lib/server/study";

// Lets the user go past today's new-card limit
export async function POST({ request }) {
  const { deck_id, count } = await request.json();
  if (typeof deck_id !== "string" || !Number.isInteger(count) || count < 1 || count > 100) {
    return json({ error: "Invalid request" }, { status: 400 });
  }
  await allowMoreNew(deck_id, count);
  return json({ ok: true });
}
