import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";

export const spanish: LanguageRules = {
  packs: [wiktionary("Spanish", 103)],
};
