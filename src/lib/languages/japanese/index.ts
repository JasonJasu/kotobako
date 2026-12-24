import type { Language } from "..";
import { romajiToKana } from "./romaji";
import { writing } from "./writing";

export const japanese: Language = {
  name: "Japanese", code: "ja", writing,
  naturalVoice: true, unspaced: true, readings: true,
  letters: /[\u3040-\u30FF\u4E00-\u9FFF]/,
  // Chinese shares the kanji, but not the kana
  isTyped: (text, deck) => /[\u3041-\u30FA]/.test(text) || (deck !== "Chinese" && /\p{Script=Han}/u.test(text)),
  // kanji (1-4) + optional okurigana (0-4) | kana run | anything else
  pieces: /[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}[\u3040-\u309F]{0,4}|[\u3040-\u309F\u30A0-\u30FF]{1,6}|[^\u3040-\u30FF\u4E00-\u9FFF\uF900-\uFAFF]+/g,
  levels: {
    name: "JLPT", deck: "JLPT", about: "The JLPT publishes no official lists, so these are estimates.",
    list: [[5, "N5", "beginner"], [4, "N4", "beginner"], [3, "N3", "intermediate"], [2, "N2", "intermediate"], [1, "N1", "advanced"]],
  },
  characters: "kanji", strokes: true, parts: true,
  grammarLevels: [[5, "N5"], [4, "N4"], [3, "N3"]], grammarHint: "tekara, must, なら…",
  searchHint: "Japanese, romaji or English", answerHint: "kana or romaji",
  cardLabels: { meaning: "意味", explanation: "説明", examples: "例文" },
  otherAnswers: (typed) => [romajiToKana(typed), romajiToKana(typed, "お")],
};
