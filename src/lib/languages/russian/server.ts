import { wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";

export const russian: LanguageRules = {
  packs: [wiktionary("Russian", 91)],
  // Headwords mark stress with a combining accent that nobody types
  wiktionary: { spelling: (s) => s.replace(/(?<=[\u0400-\u04FF])\u0301/g, "") },
};
