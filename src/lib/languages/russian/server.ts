// Russian: stress marks, which texts for learners have and nobody types, and ё, which is mostly written е.
import { commonInExamples, explain } from "#lib/server/entries.ts";
import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";
import { capital, everydayRank, firstKnown, formOrWord, isPlace, otherSpelling, relatedForms, saysMeaning, withAccents } from "../shared";
import { unstressed } from "./index";

const LANG = "Russian";

// Listed on their own too, but better known as forms: было isn't "nearly"
const AS_FORM = new Set(`было буду может начал знаешь дай дал пошёл себе та те том тем того эта вся чего ничего дни минуту утра уши`.split(/\s+/));
// The entry to show, where Wiktionary starts with another
const USUAL: Record<string, string> = { и: "conj", а: "conj", я: "pron", у: "prep", о: "prep", с: "prep", к: "prep", в: "prep" };
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "в prep": "in; at; into; on", "о prep": "about", "об prep": "about", "по prep": "along; around; by; according to", "как adv": "how; as; like", "что pron": "what; that", "у prep": "at; by; near; in the possession of",
  "а conj": "and; but; while", "то pron": "that; then", "бы particle": "would (conditional)", "вот particle": "here is; there is; this is", "это pron": "this; that; it", "этот det": "this",
  "так adv": "so; like this; like that", "бой noun": "battle; fight", "стать verb": "to become; to begin; to stand", "мир noun": "peace; world", "есть verb": "to eat; there is, there are",
  "за prep": "behind; for; after; beyond", "от prep": "from; of", "какой pron": "what; which; what kind of", "который pron": "which; who; that", "должен adj": "must; have to", "номер noun": "number",
  "лучше adv": "better; rather", "больше adv": "more; any more", "лет noun": "years (plural of год)",
};


async function baseForm(word: string, guess: boolean): Promise<string | null> {
  const typed = unstressed(word), found = await formOrWord(typed, LANG, AS_FORM);
  if (found || !guess) return found;
  const lower = typed.toLowerCase();
  return firstKnown([capital(lower), ...withAccents(lower, { е: "ё" })], LANG);
}

export const russian: LanguageRules = {
  packs: [wiktionary(LANG, 91)],
  baseForm,
  related: (word, base) => relatedForms(unstressed(word), base, LANG),
  explain: (senses) => explain(senses, LANG),
  commonness: (words) => commonInExamples(words, LANG, unstressed),
  wiktionary: {
    spelling: unstressed,
    keepsName: isPlace,
    formMeaning: saysMeaning,
    formsOfForms: true,
    onlyAnother: otherSpelling,
    forms: (e) => (e.pos === "pron" && e.forms?.length > 90 ? [] : e.forms ?? []), // the table of each personal pronoun lists all the others
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: everydayRank(USUAL, PLAIN),
  },
};
