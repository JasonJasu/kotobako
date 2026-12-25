// Russian: stress marks, which texts for learners have and nobody types, and ё, which is mostly written е.
import { commonInExamples, explain } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import type { LanguageRules } from "../server";
import { capital, everydayFirst, everydayRank, firstKnown, formOrWord, isPlace, mostUsed, otherSpelling, relatedForms, saysMeaning, smallLetters, withAccents } from "../shared";
import { wordsSpelled } from "../typed";
import { unstressed } from "../writing";
import { GRAMMAR } from "./grammar";
import { inCyrillic } from "./latin";
import { NAMES } from "./names";
import { USUAL_MEANING } from "./usual";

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

// цели are aims, though it's also a form of целить
const prefer = mostUsed(LANG, () => 2, { черт: "чёрт" });

async function baseForm(word: string, guess: boolean, exact = false): Promise<string | null> {
  const name = await NAMES.typed(unstressed(word), exact);
  if (name) return name;
  const typed = await smallLetters(unstressed(word), LANG, NAMES.has), found = await formOrWord(typed, LANG, AS_FORM, prefer);
  if (found || !guess) return found;
  const lower = typed.toLowerCase();
  return firstKnown([...NAMES.loose(lower), capital(lower), ...withAccents(lower, { е: "ё" })], LANG, prefer);
}

// The list has a word on each line, sorted by level: the lines where the levels start
const STARTS = [2, 940, 2000, 3562, 6985, 8378];
const levelList: Parser = (line, w) => {
  const word = line.match(/^\s*"([а-яё -]+)"/i)?.[1];
  if (word) w.grade(word, STARTS.findLastIndex((start) => w.line >= start) + 1, w.line);
};

export const russian: LanguageRules = {
  samples: "есть вода друг большой книга спать собака красивый школа писать дерево новый",
  packs: [wiktionary(LANG, 91), levels(LANG, "Word levels A1–C2", "Kelly project, University of Leeds, CC BY-NC-SA 2.0", [{ url: "https://raw.githubusercontent.com/rogerbf/kelly-lists/c22d493bc357afd37e5f55d290fa1b20efaa261c/source/russian.json" }]), sentences(LANG, 14, "en-ru")],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  levelSpelling: (word) => word.replaceAll("ё", "е"),
  baseForm,
  arrange: everydayFirst(USUAL_MEANING),
  isPhrase: async (text) => !!(await NAMES.typed(text)),
  alike: (_, word) => NAMES.twins(word),
  searchTyped: (typed, guess) => wordsSpelled(inCyrillic(typed), LANG, baseForm, guess),
  related: (word, base) => relatedForms(unstressed(word), base, LANG, prefer),
  explain: (senses) => explain(senses, LANG),
  grammar: GRAMMAR,
  commonness: (words) => commonInExamples(words, LANG, unstressed),
  wiktionary: {
    spelling: unstressed,
    keepsName: (e) => isPlace(e) || NAMES.keeps(e),
    formMeaning: saysMeaning,
    formsOfForms: true,
    onlyAnother: otherSpelling,
    forms: (e) => (e.pos === "pron" && e.forms?.length > 90 ? [] : e.forms ?? []), // the table of each personal pronoun lists all the others
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: everydayRank(USUAL, PLAIN),
  },
};
