import { language } from "./languages";
import { toHiragana } from "./languages/japanese/romaji";

const plain = (s: string) => toHiragana(s.normalize("NFKC").toLowerCase().replace(/\(.*?\)/g, "").replace(/[\s〜~。、.,!?！？]+/g, ""));

// Whether a typed answer matches. Languages in other letters may be typed in Latin ones too: kinou, pengyou, privet
export function isCorrect(input: string, accepted: string[], lang: string): boolean {
  const { normalAnswer = (s: string) => s, otherAnswers, sameAnswer } = language(lang);
  const tries = [input, ...(otherAnswers?.(input) ?? [])].filter((t) => t !== null).map((t) => plain(normalAnswer(t)));
  const right = new Set(accepted.map((a) => plain(normalAnswer(a))).filter(Boolean));
  return tries.some((t) => right.has(t)) || (!!sameAnswer && accepted.some((a) => sameAnswer(input, a)));
}

// Readings that count as well as the card's own, unless one has its own card in the deck: the question says it isn't that one
export function alsoAccepted(card: { also_read?: string[]; other_cards?: string[] }): string[] {
  const taken = (card.other_cards ?? []).map(plain);
  return (card.also_read ?? []).filter((r) => !taken.includes(plain(r)));
}
