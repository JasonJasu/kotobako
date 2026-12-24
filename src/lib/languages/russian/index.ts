import type { Language } from "..";
import { cefr } from "../levels";
import { unstressed } from "../writing";
import { writing } from "./writing";

export const russian: Language = {
  name: "Russian", code: "ru", writing,
  searchHint: "привет, privet or hello",
  letters: /[\u0400-\u04FF]/,
  normalAnswer: (typed) => unstressed(typed).replace(/ё/gi, "е"), // ё is mostly written е
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "чтобы, because, -ся…",
  levels: cefr("Russian", "C2", "From the word list of the Kelly project."),
};
