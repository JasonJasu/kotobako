import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

export const english: Language = {
  name: "English", code: "en", writing,
  latin: true, explainsItself: true,
  searchHint: "English",
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "used to, since, past…",
  levels: cefr("English", "C2", "From the CEFR-J word list, and the Octanove list for C1 and C2."),
};
