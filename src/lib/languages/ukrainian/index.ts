import type { Language } from "..";
import { cefr } from "../levels";
import { unstressed } from "../writing";
import { writing } from "./writing";

// The apostrophe can be typed in several ways: сім’я, сімʼя, сім'я
export const plain = (text: string) => unstressed(text).replace(/(?<=\p{L})[’ʼ‘`´](?=\p{L})/gu, "'");

export const ukrainian: Language = {
  name: "Ukrainian", code: "uk", writing,
  letters: /[іїєґ]/i, // the ones Russian doesn't have
  sharedLetters: /[\u0400-\u04FF]/,
  normalAnswer: plain,
  levels: cefr("Ukrainian", "C1", "From the Ukrainian Vocabulary Profile (PULS)."),
};
