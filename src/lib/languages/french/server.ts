import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";

export const french: LanguageRules = {
  packs: [wiktionary("French", 59)],
};
