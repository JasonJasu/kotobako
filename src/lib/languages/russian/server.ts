// Russian: stress marks, which texts for learners have and nobody types, and ё, which is mostly written е.
import { commonInExamples, explain } from "#lib/server/entries.ts";
import { levels, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import type { LanguageRules } from "../server";
import { cyrillic, rule, type Rules } from "../cyrillic";
import { capital, everydayRank, firstKnown, formOrWord, isPlace, mostUsed, otherSpelling, relatedForms, saysMeaning, smallLetters, withAccents } from "../shared";
import { wordsSpelled } from "../typed";
import { unstressed } from "../writing";
import { GRAMMAR } from "./grammar";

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

async function baseForm(word: string, guess: boolean): Promise<string | null> {
  const typed = await smallLetters(unstressed(word), LANG), found = await formOrWord(typed, LANG, AS_FORM, prefer);
  if (found || !guess) return found;
  const lower = typed.toLowerCase();
  return firstKnown([capital(lower), ...withAccents(lower, { е: "ё" })], LANG, prefer);
}

// How Russian is typed in Latin letters: what is before the first space is the likeliest
const VOWEL = "(?<=[aeiouy])", END = "(?![a-z'])";
const LATIN: Rules = [
  rule("shch", "щ сч", 0.5), rule("sch", "сч щ", 0.2), rule("sh(?=t)", "ш ч"), rule("sh", "ш щ"), rule("ch", "ч"), rule("zh", "ж"), rule("kh", "х"), rule("ts", "ц тс тьс", 0.4),
  rule(`(?:yy|iy|ii)${END}`, "ый ий", 0.2), rule("(?<=[^aeiouy ])ya", "я ья ъя", 0.7), rule("(?<=[^aeiouy ])yu", "ю ью ъю", 0.7), rule("(?<=[^aeiouy ])ye", "е ье ъе", 0.7), rule("(?<=[^aeiouy ])yo", "ё ьё ъё йо", 0.7),
  rule("ya", "я"), rule("yu", "ю"), rule("ye", "е"), rule("yo", "ё йо", 0.7), rule("ia", "ия я ья иа", 0.5), rule("iu", "ию ю ью", 0.5), rule("ie", "ие ье е", 0.5), rule("io", "ио ё", 0.5),
  rule(`${VOWEL}y`, "й"), rule(`y${END}`, "ы ый ий", 0.5), rule("y", "ы"), rule(`${VOWEL}i`, "и й", 0.4), rule("i", "и ы"),
  rule("(?<![a-z'])e", "э е", 0.1), rule("e", "е ё э", 0.7), rule("(?<=[scz]h)o", "о ё", 0.3), rule("a", "а"), rule("o", "о"), rule("u", "у"), rule("h", "х г"), rule("(?<=[eo])v(?=o)", "в г", 0.7),
];

// The list has a word on each line, sorted by level: the lines where the levels start
const STARTS = [2, 940, 2000, 3562, 6985, 8378];
const levelList: Parser = (line, w) => {
  const word = line.match(/^\s*"([а-яё -]+)"/i)?.[1];
  if (word) w.grade(word, STARTS.findLastIndex((start) => w.line >= start) + 1, w.line);
};

export const russian: LanguageRules = {
  packs: [wiktionary(LANG, 91), levels(LANG, "Word levels A1–C2", "Kelly project, University of Leeds, CC BY-NC-SA 2.0", [{ url: "https://raw.githubusercontent.com/rogerbf/kelly-lists/c22d493bc357afd37e5f55d290fa1b20efaa261c/source/russian.json" }])],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  levelSpelling: (word) => word.replaceAll("ё", "е"),
  baseForm,
  searchTyped: (typed, guess) => wordsSpelled(cyrillic(typed, LATIN, "бвдзлмнпрстфжчшщ"), LANG, baseForm, guess),
  related: (word, base) => relatedForms(unstressed(word), base, LANG, prefer),
  explain: (senses) => explain(senses, LANG),
  grammar: GRAMMAR,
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
