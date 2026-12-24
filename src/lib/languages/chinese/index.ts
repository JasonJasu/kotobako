import type { Language } from "..";
import { samePinyin } from "./tones";
import { writing } from "./writing";

export const chinese: Language = {
  name: "Chinese", code: "zh", writing,
  font: `"Songti SC","Noto Serif SC","Noto Serif CJK SC","PingFang SC","Microsoft YaHei","Noto Sans SC",serif`,
  searchHint: "Chinese, pinyin or English",
  answerHint: "characters or pinyin", sameAnswer: samePinyin,
  onlineVoice: "zh-CN", unspaced: true, characters: "characters", strokes: true,
  grammarLevels: [[1, "HSK 1"], [2, "HSK 2"], [3, "HSK 3"]], grammarHint: "把, because, 了…",
  levels: {
    name: "HSK", about: "From the word lists of the new HSK, published in November 2025.",
    list: [[1, "HSK 1", "beginner"], [2, "HSK 2", "beginner"], [3, "HSK 3", "beginner"], [4, "HSK 4", "intermediate"], [5, "HSK 5", "intermediate"], [6, "HSK 6", "intermediate"], [7, "HSK 7–9", "advanced"]],
  },
  letters: /[\u4E00-\u9FFF]/,
  pieces: /[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}|[^\u4E00-\u9FFF\uF900-\uFAFF]+/g,
};
