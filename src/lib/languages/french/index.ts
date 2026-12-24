import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

export const french: Language = {
  name: "French", code: "fr", writing,
  latin: true,
  normalAnswer: (typed) => typed.trim().replace(/’/g, "'").replace(/^(?:(?:le|la|les|un|une) +|l')(?=.)/i, ""), // the article may be typed too
  levels: cefr("French", "C2", "From FLELex, which is based on French textbooks and readers."),
};
