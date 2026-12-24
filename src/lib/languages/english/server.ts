// English forms: went → go, but building is also a word of its own (see ./forms).
import { baseWords, firstEntry, formOf, listed } from "#lib/server/entries.ts";
import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";
import { GRAMMAR } from "./grammar";
import { formMeans } from "./forms";

const LANG = "English";

export const english: LanguageRules = {
  packs: [wiktionary(LANG, 534)],
  grammar: GRAMMAR,
  async baseForm(word) {
    const form = await listed(word, LANG);
    if (!form) return formOf(word, LANG);
    const [base] = await baseWords(form, LANG);
    return base && formMeans(form, base) === "base" ? base : form;
  },
  async related(word, base) {
    const lower = word.toLowerCase();
    const own = base !== word && base !== lower ? await firstEntry(lower, LANG) : undefined;
    const form = base === word ? word : lower;
    return { ...(own && { own_entry: own }), form_of: (await baseWords(form, LANG)).filter((b) => b !== base && formMeans(form, b) !== "own").slice(0, 2) };
  },
};
