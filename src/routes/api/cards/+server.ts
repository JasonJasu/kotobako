import { json } from "@sveltejs/kit";
import { getDB } from "$lib/server/db";

export async function GET({ url }) {
  const db = getDB();
  const deck_id = url.searchParams.get("deck_id");
  const due = url.searchParams.get("due") === "1";
  const limit = Number(url.searchParams.get("limit") ?? 50);
  const now = Math.floor(Date.now() / 1000);

  // Always require deck_id — NULL-deck cards are dict cache only
  const baseWhere = deck_id
    ? "deck_id IS NOT NULL AND deck_id=?"
    : "deck_id IS NOT NULL";
  const baseArgs: (string | number)[] = deck_id ? [deck_id] : [];

  if (due) {
    // Phase 1: all cards due now (new + scheduled reviews)
    // due_date<=now covers both: new cards (repetitions=0, due_date=created_at)
    // and scheduled reviews (repetitions>0, due_date set by SRS after last review)
    const dueSql = `SELECT * FROM cards WHERE ${baseWhere} AND due_date<=?
      ORDER BY repetitions ASC, is_discovery DESC, due_date ASC LIMIT ?`;
    const dueRows = (await db.execute({ sql: dueSql, args: [...baseArgs, now, limit] })).rows;

    let rows = dueRows;

    if (rows.length < limit) {
      // Phase 2: board not full — show worst-performing cards not yet due
      // Only cards with future due_date (not currently due, already scheduled)
      // Sorted by weakest: lowest last_quality, then lowest ease_factor
      const dueIds = dueRows.map((r: any) => r.id);
      const excludeSql = dueIds.length
        ? `AND id NOT IN (${dueIds.map(() => "?").join(",")})`
        : "";
      const fallbackSql = `SELECT * FROM cards WHERE ${baseWhere}
        AND repetitions>0
        AND due_date > ?
        ${excludeSql}
        ORDER BY last_quality ASC, ease_factor ASC
        LIMIT ?`;
      const fallbackArgs = [
        ...baseArgs,
        now,
        ...(dueIds.length ? dueIds : []),
        limit - rows.length,
      ];
      const fallbackRows = (await db.execute({ sql: fallbackSql, args: fallbackArgs })).rows;
      rows = [...rows, ...fallbackRows];
    }

    return json(rows.map((r: any) => ({
      ...r,
      examples: JSON.parse((r.examples as string) || "[]"),
      words: JSON.parse((r.words as string) || "[]"),
      _fallback: (r as any).due_date > now,  // true = this card isn't actually due yet
    })));
  }

  // Non-due query (manage tab etc)
  const sql = `SELECT * FROM cards WHERE ${baseWhere}
    ORDER BY is_discovery DESC, due_date ASC LIMIT ?`;
  const rows = (await db.execute({ sql, args: [...baseArgs, limit] })).rows;
  return json(rows.map((r: any) => ({
    ...r,
    examples: JSON.parse((r.examples as string) || "[]"),
    words: JSON.parse((r.words as string) || "[]"),
  })));
}

export async function DELETE({ url }) {
  const id = url.searchParams.get("id");
  if (!id) return json({ error: "id required" }, { status: 400 });
  await getDB().execute({ sql: "DELETE FROM cards WHERE id=?", args: [id] });
  return json({ deleted: true });
}
