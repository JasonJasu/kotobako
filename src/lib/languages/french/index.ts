import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

export const french: Language = {
  name: "French", code: "fr", writing,
  latin: true, accentsOptional: true,
  normalAnswer: (typed) => typed.trim().replace(/’/g, "'").replace(/^(?:(?:le|la|les|un|une) +|l')(?=.)/i, ""), // the article may be typed too
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "parce que, because, subjonctif…",
  levels: cefr("French", "C2", "From FLELex, which is based on French textbooks and readers."),
};
