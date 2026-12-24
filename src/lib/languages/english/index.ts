import type { Language } from "..";
import { writing } from "./writing";

export const english: Language = {
  name: "English", code: "en", writing,
  latin: true, explainsItself: true,
  searchHint: "English",
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "used to, since, past…",
};
