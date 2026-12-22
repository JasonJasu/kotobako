// Deleted cards wait in their own table, so nothing else in the app has to skip them.
import { getDB } from "./db";

export async function trashCard(id: string): Promise<boolean> {
  const db = getDB();
  const card = (await db.execute({ sql: "SELECT * FROM cards WHERE id=?", args: [id] })).rows[0];
  if (!card) return false;
  await db.batch([
    { sql: "INSERT INTO deleted_cards (id, deck_id, word, data) VALUES (?,?,?,?)", args: [id, card.deck_id, card.word, JSON.stringify({ ...card })] },
    { sql: "DELETE FROM cards WHERE id=?", args: [id] },
  ], "write");
  return true;
}

// Returns an error message, or null when the card is back in its deck with its schedule
export async function restoreCard(id: string): Promise<string | null> {
  const db = getDB();
  const row = (await db.execute({ sql: "SELECT * FROM deleted_cards WHERE id=?", args: [id] })).rows[0];
  if (!row) return "That card isn't in the trash";
  const twin = await db.execute({ sql: "SELECT 1 FROM cards WHERE deck_id=? AND word=?", args: [row.deck_id, row.word] });
  if (twin.rows.length) return `The deck already has a card for ${row.word}`;
  const data = JSON.parse(String(row.data));
  const columns = (await db.execute("PRAGMA table_info(cards)")).rows.map((r) => String(r.name)).filter((c) => data[c] !== undefined);
  await db.batch([
    { sql: `INSERT INTO cards (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`, args: columns.map((c) => data[c]) },
    { sql: "DELETE FROM deleted_cards WHERE id=?", args: [id] },
  ], "write");
  return null;
}

export async function deleteForever(id: string | null) {
  const db = getDB();
  const which = id ? "id=?" : "deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL)"; // what the trash shows
  const args = id ? [id] : [];
  await db.batch([
    { sql: `DELETE FROM reviews WHERE card_id IN (SELECT id FROM deleted_cards WHERE ${which})`, args },
    { sql: `DELETE FROM deleted_cards WHERE ${which}`, args },
  ], "write");
}
