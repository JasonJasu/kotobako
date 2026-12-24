import type { Language } from "..";
import { writing } from "./writing";

export const spanish: Language = {
  name: "Spanish", code: "es", writing,
  latin: true,
  accents: /[ñ¡¿áíóú]/i,
};
