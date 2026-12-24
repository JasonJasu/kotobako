// French: l', d' and qu' in front of words, pronouns after verbs, and accents.
import { commonInExamples, explain } from "#lib/server/entries.ts";
import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";
import { accentTwins, capital, everydayRank, firstKnown, formOrWord, isPlace, otherSpelling, relatedForms, saysMeaning, withAccents } from "../shared";

const LANG = "French";
const ACCENTS = { a: "àâ", c: "ç", e: "éèêë", i: "îï", o: "ô", u: "ùûü" };

// l'eau, qu'il, donne-moi, est-ce, va-t-il
const BEFORE = /^(?:[ldjmtsnc]|(?:jus|lors|puis|quoi)?qu)'(?=\p{L})/iu;
const AFTER = /-(?:t-)?(?:je|tu|ils?|elles?|on|nous|vous|moi|toi|lui|leur|l[ae]s?|y|en|ce|ci|là)$/i;

// Listed on their own too, but better known as forms: est isn't "east"
const AS_FORM = new Set(`est a as ai ayant une fait dit vu pu dû fini parti donné donne passe laisse allez belle bonne première haute blanche sera soit fut`.split(/\s+/));
// The entry to show, where Wiktionary starts with another
const USUAL: Record<string, string> = {
  son: "det", leur: "det", pas: "adv", pendant: "prep", personne: "noun", devoir: "verb",
};
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "quelqu'un pron": "someone; somebody; anyone", "mieux adv": "better; best", "voiture noun": "car", "cours noun": "course; class; lesson", "coup noun": "blow; hit; shot; time",
  "beau adj": "beautiful; handsome; fine", "seul adj": "alone; only", "devant prep": "in front of; before", "peine noun": "trouble; sorrow; punishment", "pas adv": "not", "on pron": "one; people; you; we",
  "moins adv": "less; minus", "partir verb": "to leave; to go away", "gens noun": "people", "fête noun": "party; celebration; holiday", "droite noun": "right (side)",
};

async function baseForm(word: string, guess: boolean): Promise<string | null> {
  const typed = word.replaceAll("’", "'");
  const found = await formOrWord(typed, LANG, AS_FORM);
  if (found) return found;
  const inner = typed.replace(BEFORE, "").replace(AFTER, "");
  if (inner !== typed) return baseForm(inner, guess);
  if (!guess) return null;
  const lower = typed.toLowerCase();
  const spellings = [lower, lower.replaceAll("oe", "œ")].flatMap((w) => [w, ...withAccents(w, ACCENTS)]);
  return firstKnown([capital(lower), ...spellings, ...spellings.map(capital)], LANG);
}

export const french: LanguageRules = {
  packs: [wiktionary(LANG, 59)],
  baseForm,
  related: (word, base) => relatedForms(word, base, LANG),
  explain: (senses) => explain(senses, LANG),
  alike: (typed, word) => accentTwins(typed, word, LANG, ACCENTS),
  commonness: (words) => commonInExamples(words, LANG),
  wiktionary: {
    keepsName: (e) => isPlace(e) || e.word === "États-Unis",
    formMeaning: saysMeaning,
    formsOfForms: true,
    onlyAnother: otherSpelling,
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: everydayRank(USUAL, PLAIN),
  },
};
