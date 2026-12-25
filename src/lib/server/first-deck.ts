// Kotobako starts with one empty deck, My Words, for Japanese. If the first dictionary is for another language, so is the deck.
import { FIRST_DECK, getDB } from "./db";
import { installedLanguages } from "./dictionaries";

export async function matchFirstDeck() {
  const db = getDB(), languages = await installedLanguages();
  if (languages.length !== 1 || languages[0] === FIRST_DECK.language) return;
  await db.execute({
    sql: `UPDATE decks SET language=? WHERE name=? AND language=? AND (SELECT COUNT(*) FROM decks)=1
          AND NOT EXISTS (SELECT 1 FROM cards) AND NOT EXISTS (SELECT 1 FROM deleted_cards)`,
    args: [languages[0], FIRST_DECK.name, FIRST_DECK.language],
  });
}
