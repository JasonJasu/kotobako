import type { Language } from "..";
import { hangul } from "./latin";
import { writing } from "./writing";

export const korean: Language = {
  name: "Korean", code: "ko", writing,
  searchHint: "친구, chingu or friend",
  grammarLevels: [[1, "TOPIK 1"], [2, "TOPIK 2"], [3, "TOPIK 3"]], grammarHint: "-지만, because, 못…",
  levels: {
    name: "NIKL", deck: "Korean", about: "From the learners' word list of the National Institute of Korean Language. The TOPIK exam publishes no official lists; Beginner is close to TOPIK I.",
    list: [[1, "Beginner", "beginner"], [2, "Intermediate", "intermediate"], [3, "Advanced", "advanced"]],
  },
  answerHint: "Hangul or Latin letters", otherAnswers: (typed) => hangul(typed).filter(([, cost]) => cost <= 1.6).map(([word]) => word),
  letters: /[\uAC00-\uD7AF]/,
  pieces: /[\uAC00-\uD7AF]+|[^\uAC00-\uD7AF]+/g,
};
