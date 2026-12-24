import type { Language } from "..";
import { writing } from "./writing";

export const indonesian: Language = {
  name: "Indonesian", code: "id", writing,
  latin: true,
  grammarLevels: [[1, "A1"], [2, "A2"], [3, "B1"]], grammarHint: "sudah, because, ber-…",
};
