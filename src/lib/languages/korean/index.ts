import type { Language } from "..";

export const korean: Language = {
  name: "Korean", code: "ko",
  letters: /[\uAC00-\uD7AF]/,
  pieces: /[\uAC00-\uD7AF]+|[^\uAC00-\uD7AF]+/g,
};
