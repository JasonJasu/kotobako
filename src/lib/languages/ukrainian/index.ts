import type { Language } from "..";
import { cefr } from "../levels";
import { unstressed } from "../writing";
import { inCyrillic } from "./latin";
import { writing } from "./writing";

// The apostrophe can be typed in several ways: сім’я, сімʼя, сім'я
export const plain = (text: string) => unstressed(text).replace(/(?<=\p{L})[’ʼ‘`´](?=\p{L})/gu, "'");

export const ukrainian: Language = {
  name: "Ukrainian", code: "uk", writing,
  searchHint: "привіт, pryvit or hello",
  letters: /[іїєґ]/i, // the ones Russian doesn't have
  sharedLetters: /[\u0400-\u04FF]/,
  answerHint: "Cyrillic or Latin letters", otherAnswers: (typed) => inCyrillic(typed).filter(([, cost]) => cost <= 2).map(([word]) => word),
  normalAnswer: plain,
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "щоб, because, -ся…",
  levels: cefr("Ukrainian", "C1", "From the Ukrainian Vocabulary Profile (PULS)."),
};
