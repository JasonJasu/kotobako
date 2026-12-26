// The decks of the public preview, and of visitors where people have accounts: one for each installed dictionary, named after its language, with everyday words to try.
import { randomUUID } from "node:crypto";
import { LANGUAGES } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { getDB } from "./db";
import { installedLanguages } from "./dictionaries";
import { lookup, saveCard } from "./lookup";
import { writeValue } from "./settings";

// Made anew at every start and when a language is added or removed, so they always fit the dictionaries
export async function makeSampleDecks() {
  const db = getDB(), installed = await installedLanguages();
  await db.batch(["DELETE FROM cards", "DELETE FROM decks", "DELETE FROM settings"], "write");
  await writeValue("theme", "system");
  // The newest deck is listed first, and the first language should be
  for (const lang of LANGUAGES.filter((l) => installed.includes(l)).toReversed()) {
    const id = randomUUID();
    await db.execute({ sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)", args: [id, lang, lang] });
    for (const word of rules(lang).samples?.split(" ") ?? []) {
      const data = await lookup(word, lang);
      if (data) await saveCard(id, data);
    }
  }
}
