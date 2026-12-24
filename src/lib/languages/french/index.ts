import type { Language } from "..";
import { writing } from "./writing";

export const french: Language = {
  name: "French", code: "fr", writing,
  latin: true,
};
