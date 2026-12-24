// Adds what the screen shows beside a stored card, such as furigana and pitch accent.
import { rules } from "#lib/languages/server.ts";

export async function present<T extends { word: string; reading: string | null; language: string; translation: string; word_class: string; examples: string[]; id?: string; deck_id?: string; entry_id?: number }>(card: T) {
  return (await rules(card.language).present?.(card) as T | undefined) ?? card;
}
