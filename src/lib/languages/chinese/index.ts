import type { Language } from "..";
import { writing } from "./writing";

export const chinese: Language = {
  name: "Chinese", code: "zh", writing,
  onlineVoice: "zh-CN", unspaced: true, characters: "characters",
  letters: /[\u4E00-\u9FFF]/,
  pieces: /[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}|[^\u4E00-\u9FFF\uF900-\uFAFF]+/g,
};
