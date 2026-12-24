import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

// Headwords and texts for learners mark the stress with a combining accent that nobody types
export const unstressed = (text: string) => text.replace(/(?<=[\u0400-\u04FF])[\u0300\u0301]/g, "");

export const russian: Language = {
  name: "Russian", code: "ru", writing,
  letters: /[\u0400-\u04FF]/,
  normalAnswer: (typed) => unstressed(typed).replace(/ё/gi, "е"), // ё is mostly written е
  levels: cefr("Russian", "C2", "From the word list of the Kelly project."),
};
