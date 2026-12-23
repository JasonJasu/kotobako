import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { present } from "#lib/server/present.ts";
import { undoReview } from "#lib/server/study.ts";

export async function POST({ request }) {
  const { deck_id } = await readBody(request, { deck_id: "text" });
  const undone = await undoReview(deck_id);
  return undone ? json({ ...undone, card: await present(undone.card) }) : json({ error: "Nothing to undo today" }, { status: 404 });
}
