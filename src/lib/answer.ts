import { romajiToKana, toHiragana } from "./romaji";

const plain = (s: string) => toHiragana(s.normalize("NFKC").toLowerCase().replace(/\(.*?\)/g, "").replace(/[\s〜~。、.,!?！？]+/g, ""));

// Whether a typed answer matches; Japanese may be typed as kanji, kana or romaji
export function isCorrect(input: string, accepted: string[], lang: string): boolean {
  const tries = [input, ...(lang === "Japanese" ? [romajiToKana(input), romajiToKana(input, "お")] : [])].filter((t) => t !== null).map(plain);
  return tries.some((t) => t !== "" && accepted.some((a) => plain(a) === t));
}

// Readings that count as well as the card's own, unless one has its own card in the deck: the question says it isn't that one
export function alsoAccepted(card: { also_read?: string[]; other_cards?: string[] }): string[] {
  const taken = (card.other_cards ?? []).map(plain);
  return (card.also_read ?? []).filter((r) => !taken.includes(plain(r)));
}
