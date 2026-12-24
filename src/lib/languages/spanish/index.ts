import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

export const spanish: Language = {
  name: "Spanish", code: "es", writing,
  latin: true, accentsOptional: true,
  normalAnswer: (typed) => typed.trim().replace(/^(?:el|la|los|las|una?) +(?=.)/i, ""), // the article may be typed too
  accents: /[ñ¡¿áíóú]/i,
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "porque, because, subjuntivo…",
  levels: cefr("Spanish", "C1", "Estimated from ELELex, which counts words in Spanish textbooks and readers."),
};
