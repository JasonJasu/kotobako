import type { Language } from "..";
import { writing } from "./writing";

export const korean: Language = {
  name: "Korean", code: "ko", writing,
  letters: /[\uAC00-\uD7AF]/,
  pieces: /[\uAC00-\uD7AF]+|[^\uAC00-\uD7AF]+/g,
};
