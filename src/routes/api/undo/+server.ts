import { json } from "@sveltejs/kit";
import { undoReview } from "$lib/server/study";

export async function POST({ request }) {
  const { deck_id } = await request.json();
  const undone = await undoReview(deck_id);
  return undone ? json(undone) : json({ error: "Nothing to undo today" }, { status: 404 });
}
