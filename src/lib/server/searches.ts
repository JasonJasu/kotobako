import { toHiragana } from "#lib/languages/japanese/romaji.ts";
import { getDB } from "./db";
import { findEntries } from "./entries";

// Tells whether any deck has a card for a word; 辛い read からい and 辛い read つらい are different cards
export async function cardFinder(language: string): Promise<(word: string, reading: string) => boolean> {
  const cards = new Map<string, (string | null)[]>();
  for (const c of (await getDB().execute({
    sql: "SELECT c.word, c.reading FROM cards c JOIN decks d ON d.id=c.deck_id WHERE d.deleted_at IS NULL AND c.language=?", args: [language],
  })).rows) cards.set(String(c.word), [...(cards.get(String(c.word)) ?? []), c.reading as string | null]);
  return (word, reading) => !!cards.get(word)?.some((r) => !r || !reading || toHiragana(r) === toHiragana(reading));
}

// Updating a dictionary renumbers its entries, so the one a search was about is found again by its reading
export async function currentEntries<T extends Record<string, any>>(rows: T[], language: string): Promise<T[]> {
  const entries = await findEntries(rows.map((r) => String(r.word)), language);
  return rows.map((r) => {
    const same = (entries.get(String(r.word)) ?? []).filter((e) => !r.reading || toHiragana(e.reading ?? e.form) === toHiragana(String(r.reading)));
    return { ...r, entry_id: (same.find((e) => e.id === r.entry_id) ?? same[0])?.id ?? null };
  });
}

// Words looked up on two or more days that have no card and aren't marked as known, most often first
export async function worthSaving(language: string) {
  const { rows } = await getDB().execute({
    // With MAX, SQLite takes the other columns from the latest row
    sql: `SELECT word, reading, translation, entry_id, COUNT(*) days, MAX(searched_at) searched_at FROM searches s
          WHERE language=? AND NOT EXISTS (SELECT 1 FROM known_words k WHERE k.word=s.word AND k.language=s.language)
          GROUP BY word, reading HAVING days>1 ORDER BY days DESC, searched_at DESC`,
    args: [language],
  });
  const hasCard = await cardFinder(language);
  return currentEntries(rows.filter((r) => !hasCard(String(r.word), String(r.reading))), language);
}
