import { json } from "@sveltejs/kit";
import { getDB } from "$lib/server/db";

export async function GET({ url }) {
  const db = getDB();
  const deck_id = url.searchParams.get("deck_id");
  const now = Math.floor(Date.now() / 1000);
  const todayStart = now - (now % 86400);

  // Always exclude NULL-deck (dictionary cache) cards from stats
  const base = deck_id ? "WHERE deck_id=?" : "WHERE deck_id IS NOT NULL";
  const args = deck_id ? [deck_id] : [];
  const and = "AND";

  const [total, due, learned, reviewedToday] = await Promise.all([
    db.execute({ sql: `SELECT COUNT(*) n FROM cards ${base}`, args }),
    db.execute({
      sql: `SELECT COUNT(*) n FROM cards ${base} ${and} due_date<=?`,
      args: [...args, now],
    }),
    db.execute({
      sql: `SELECT COUNT(*) n FROM cards ${base} ${and} repetitions>2`,
      args,
    }),
    db.execute({
      sql: `SELECT COUNT(*) n FROM cards ${base} ${and} last_quality>=0 AND due_date>=?`,
      args: [...args, todayStart],
    }),
  ]);

  return json({
    total: total.rows[0].n,
    due: due.rows[0].n,
    learned: learned.rows[0].n,
    reviewedToday: reviewedToday.rows[0].n,
  });
}
