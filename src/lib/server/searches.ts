import { toHiragana } from "$lib/romaji";
import { getDB } from "./db";

// Tells whether any deck has a card for a word; 辛い read からい and 辛い read つらい are different cards
export async function cardFinder(language: string): Promise<(word: string, reading: string) => boolean> {
  const cards = new Map<string, (string | null)[]>();
  for (const c of (await getDB().execute({
    sql: "SELECT c.word, c.reading FROM cards c JOIN decks d ON d.id=c.deck_id WHERE d.deleted_at IS NULL AND c.language=?", args: [language],
  })).rows) cards.set(String(c.word), [...(cards.get(String(c.word)) ?? []), c.reading as string | null]);
  return (word, reading) => !!cards.get(word)?.some((r) => !r || !reading || toHiragana(r) === toHiragana(reading));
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
  return rows.filter((r) => !hasCard(String(r.word), String(r.reading)));
}
