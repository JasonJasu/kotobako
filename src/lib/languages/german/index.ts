import type { Language } from "..";
import { cefr } from "../levels";
import { writing } from "./writing";

export const german: Language = {
  name: "German", code: "de", writing,
  latin: true,
  accents: /[äöß]/i,
  // The article may be typed too, and ä, ö, ü, ß may be ae, oe, ue, ss
  normalAnswer: (typed) => typed.trim().toLowerCase().replace(/^(der|die|das) +(?=.)/, "").replace(/[äöüß]/g, (c) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" })[c]!),
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "weil, because, Dativ…",
  levels: cefr("German", "B1", "From the word lists of the Goethe-Zertifikat exams, which end at B1."),
};
