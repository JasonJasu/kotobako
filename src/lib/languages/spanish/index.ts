import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

export const spanish: Language = {
  name: "Spanish", code: "es", writing,
  latin: true,
  normalAnswer: (typed) => typed.trim().replace(/^(?:el|la|los|las|una?) +(?=.)/i, ""), // the article may be typed too
  accents: /[ñ¡¿áíóú]/i,
  levels: cefr("Spanish", "C1", "Estimated from ELELex, which counts words in Spanish textbooks and readers."),
};
