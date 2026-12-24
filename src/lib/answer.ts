import { language } from "./languages";
import { toHiragana } from "./languages/japanese/romaji";

const plain = (s: string) => toHiragana(s.normalize("NFKC").toLowerCase().replace(/\(.*?\)/g, "").replace(/[\s〜~。、.,!?！？]+/g, ""));

// Whether a typed answer matches. Languages in other letters may be typed in Latin ones too: kinou, pengyou, privet
export function isCorrect(input: string, accepted: string[], lang: string): boolean {
  const { normalAnswer = (s: string) => s, otherAnswers, sameAnswer } = language(lang);
  const tries = [input, ...(otherAnswers?.(input) ?? [])].filter((t) => t !== null).map((t) => plain(normalAnswer(t)));
  const right = new Set(accepted.map((a) => plain(normalAnswer(a))).filter(Boolean));
  return tries.some((t) => right.has(t)) || (!!sameAnswer && accepted.some((a) => sameAnswer(input, a))) || missingAccents(input, accepted, lang) !== null;
}

// The right spelling of an answer that only lacks accents: étudiante for etudiante. A wrong accent, as in pére, isn't one that was left out.
export function missingAccents(input: string, accepted: string[], lang: string): string | null {
  const { accentsOptional, normalAnswer = (s: string) => s } = language(lang);
  if (!accentsOptional) return null;
  const letters = (s: string) => [...plain(normalAnswer(s))], typed = letters(input);
  const bare = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace("œ", "oe").replace("æ", "ae");
  const fits = (right: string[]) => {
    let at = 0;
    for (const letter of right) {
      const found = [letter, bare(letter)].find((l) => typed.slice(at, at + l.length).join("") === l);
      if (!found) return false;
      at += found.length;
    }
    return at > 0 && at === typed.length;
  };
  const all = accepted.map((a) => ({ a, right: letters(a) }));
  return all.some(({ right }) => right.join("") === typed.join("")) ? null : (all.find(({ right }) => fits(right))?.a ?? null);
}

// Readings that count as well as the card's own, unless one has its own card in the deck: the question says it isn't that one
export function alsoAccepted(card: { also_read?: string[]; other_cards?: string[] }): string[] {
  const taken = (card.other_cards ?? []).map(plain);
  return (card.also_read ?? []).filter((r) => !taken.includes(plain(r)));
}
