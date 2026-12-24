import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";

export const korean: LanguageRules = {
  packs: [wiktionary("Korean", 22)],
  shortWords: true, // most are
  attachedEndings: true,
};
