// Words of another alphabet typed in Latin letters: privet, chingu. People spell them in many ways, so every likely
// spelling is worked out, and the dictionary says which of them exist.
import { getDictDB } from "#lib/server/dict-db.ts";
import { findEntries, usage, type EnglishMatch } from "#lib/server/entries.ts";
import { capital } from "./shared";

export type Option = [text: string, cost: number]; // the higher the cost, the less likely it is meant

// The likeliest combinations of one option of each part
export function combine(parts: Option[][], most = 3000): Option[] {
  let all: Option[] = [["", 0]];
  for (const options of parts) {
    all = all.flatMap(([text, cost]) => options.map(([more, extra]): Option => [text + more, cost + extra]));
    if (all.length > most) all = all.sort((a, b) => a[1] - b[1]).slice(0, most);
  }
  const best = new Map<string, number>();
  for (const [text, cost] of all) if (!(best.get(text)! <= cost)) best.set(text, cost);
  return [...best].sort((a, b) => a[1] - b[1]);
}

// The spellings that are in the dictionary, or are a form of a word that is
async function existing(spellings: Option[], lang: string): Promise<Option[]> {
  const all = new Map([...spellings.map(([s, cost]): Option => [capital(s), cost]), ...spellings]);
  const { rows } = await (await getDictDB()).execute({
    sql: `SELECT value form FROM json_each(?) WHERE EXISTS (SELECT 1 FROM forms WHERE language=? AND form=value) OR EXISTS (SELECT 1 FROM inflections WHERE language=? AND form=value)`,
    args: [JSON.stringify([...all.keys()]), lang, lang],
  });
  return rows.map((r): Option => [String(r.form), all.get(String(r.form))!]).sort((a, b) => a[1] - b[1]);
}

// The words that the spellings lead to, the likeliest and most used first. With `guess`, also those whose endings only the rules of the language know.
export async function wordsSpelled(spellings: Option[], lang: string, baseForm: (word: string, guess: boolean) => Promise<string | null>, guess = false): Promise<EnglishMatch[]> {
  const known = (await existing(spellings, lang)).slice(0, 40), costs = new Map<string, number>();
  for (const [form, cost] of known.length || !guess ? known : spellings.slice(0, 60)) {
    const word = await baseForm(form, false);
    if (word && !(costs.get(word)! <= cost)) costs.set(word, cost);
  }
  const words = [...costs.keys()], entries = await findEntries(words, lang), { uses } = await usage(words, lang);
  const points = (word: string) => ((uses.get(word) ?? 0) + 0.5) / 6 ** costs.get(word)!;
  return words.sort((a, b) => points(b) - points(a)).slice(0, 8).flatMap((word) => {
    const e = entries.get(word)?.[0];
    return e ? [{ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0], word_class: e.word_class, common: !!e.common }] : [];
  });
}
