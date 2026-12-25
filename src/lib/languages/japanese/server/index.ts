// Japanese: kana and kanji, words without spaces, inflection, names, pitch and grammar.
import type { LanguageRules } from "../../server";
import { related } from "./forms";
import { GRAMMAR } from "./grammar";
import { explanations, jawiktionary } from "./explanations";
import { difficulty, kanjiHint, kanjiInfo, kanjiWords, neighbours } from "./kanji";
import { findNames, nameCard } from "./names";
import { arrange } from "./order";
import { packs } from "./packs";
import { parsers, textFiles } from "./parsers";
import { annotate, conjugation, present } from "./present";
import { getJapaneseReading } from "./reading";
import { baseForm, readTheSame, searchRomaji, soundsLike } from "./search";
import { similarWords } from "./similar";
import { contentWords, findInSentence, findWords, wordParts, wordsIn } from "./text";
import { speak } from "./voice";

export const japanese: LanguageRules = {
  samples: "食べる 水 友達 大きい 本 寝る 犬 美しい 学校 書く 木 新しい",
  packs, textFiles,
  parsers: { ...parsers, jawiktionary },
  baseForm,
  arrange,
  related,
  // つち is 土, but もらう stays もらう, whose entry starts with the kana
  heading: (base, word) => (/^[\u3041-\u309Fー]+$/.test(base) && /\p{Script=Han}/u.test(word) ? word : base),
  // A short kana word that resembles another is a typo, and splitting it gives nonsense
  parts: async (word, suggestions) => (suggestions.length && /^[\u3040-\u30FF]{1,7}$/.test(word) ? [] : wordParts(word)),
  similar: similarWords,
  soundsLike,
  alike: async (typed, word) => ((await baseForm(typed, true, true)) === typed ? [] : readTheSame(typed, word)),
  neighbours,
  names: { find: findNames, card: nameCard },
  searchTyped: searchRomaji,
  glossBreak: "; ",
  present: async (card) => ({ ...(await present(card)), explanations: await explanations(card) }),
  conjugation,
  hint: kanjiHint,
  marksCommon: true,
  difficulty,
  grammar: GRAMMAR, annotate,
  characters: { info: kanjiInfo, words: kanjiWords },
  speak,
  findWords, contentWords, findInSentence, wordsIn,
  // 辛い（からい） asks for one of the word's readings
  splitReading(typed) {
    const m = typed.match(/^(.+?)[(（[［【]([\u3040-\u30FF]+)[)）\]］】]$/);
    return m && [m[1], m[2]];
  },
  guessReading: getJapaneseReading,
};
