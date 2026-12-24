// Spanish: accents, and small words that are also something else.
import { commonInExamples, explain } from "#lib/server/entries.ts";
import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";
import { accentTwins, capital, everydayRank, firstKnown, formOrWord, isPlace, otherSpelling, relatedForms, saysMeaning, withAccents } from "../shared";

const LANG = "Spanish";
const ACCENTS = { a: "á", e: "é", i: "í", o: "ó", u: "úü", n: "ñ" };

// Listed on their own too, but better known as forms: son isn't "tone"
const AS_FORM = new Set(`son era es ha han he haya había hace puede va van ve vez veces sé sabes pasa deja dejado queda mira trata dado primera nueva buena mala alta baja sus dice sea sido`.split(/\s+/));
// The entry to show, where Wiktionary starts with another
const USUAL: Record<string, string> = { sino: "conj", partido: "noun", incluso: "adv", sentido: "noun" };
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "su det": "his; her; its; their; your (formal)", "mi det": "my", "tu det": "your", "eso pron": "that", "esto pron": "this", "lo pron": "him; it", "les pron": "them; to them",
  "estado noun": "state; condition", "mayor adj": "bigger; older; main", "hay verb": "there is; there are", "primero adj": "first", "juego noun": "game; play",
};

async function baseForm(word: string, guess: boolean): Promise<string | null> {
  const found = await formOrWord(word, LANG, AS_FORM);
  if (found || !guess) return found;
  const lower = word.toLowerCase(), spellings = [lower, ...withAccents(lower, ACCENTS)];
  return firstKnown([capital(lower), ...spellings, ...spellings.map(capital)], LANG);
}

export const spanish: LanguageRules = {
  packs: [wiktionary(LANG, 103)],
  baseForm,
  related: (word, base) => relatedForms(word, base, LANG),
  explain: (senses) => explain(senses, LANG),
  alike: (typed, word) => accentTwins(typed, word, LANG, ACCENTS),
  commonness: (words) => commonInExamples(words, LANG),
  wiktionary: {
    keepsName: isPlace,
    formMeaning: saysMeaning,
    formsOfForms: true,
    onlyAnother: otherSpelling,
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: everydayRank(USUAL, PLAIN),
  },
};
