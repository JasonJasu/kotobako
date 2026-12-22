import { json } from "@sveltejs/kit";
import { getDB } from "$lib/server/db";
import { makeCloze } from "$lib/server/cloze";
import { present } from "$lib/server/present";
import { trashCard } from "$lib/server/trash";
import { parseCard, practiceQueue, studyQueue } from "$lib/server/study";

// ?queue=due → what to study now, ?queue=practice → extra practice, otherwise every card in the deck
export async function GET({ url }) {
  const deck_id = url.searchParams.get("deck_id");
  if (!deck_id) return json({ error: "deck_id required" }, { status: 400 });
  const queue = url.searchParams.get("queue");
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 80));
  if (queue === "due" || queue === "practice") {
    const cards = await (queue === "due" ? studyQueue : practiceQueue)(deck_id, limit);
    const cloze = url.searchParams.get("mode") === "cloze";
    return json(await Promise.all(cards.map(async (c) => ({ ...(await present(c)), cloze: cloze ? await makeCloze(c) : null }))));
  }
  const { rows } = await getDB().execute({ sql: "SELECT * FROM cards WHERE deck_id=? ORDER BY due_date, created_at", args: [deck_id] });
  return json(rows.map(parseCard));
}

// Moves a card to the trash
export async function DELETE({ url }) {
  const id = url.searchParams.get("id");
  if (!id) return json({ error: "id required" }, { status: 400 });
  return (await trashCard(id)) ? json({ deleted: true }) : json({ error: "Card not found" }, { status: 404 });
}
