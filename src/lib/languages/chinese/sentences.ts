// Example sentences from Tatoeba, since the dictionary has none
import { getDictDB, type Example } from "#lib/server/dict-db.ts";
import { usage } from "#lib/server/entries.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { segmentChinese } from "./server";

const LANG = "Chinese";

// 我們試試看！ and its translation, with a tab between them
export const sentencePairs: Parser = (line, w) => {
  const [text = "", en = ""] = line.split("\t").map((s) => s.trim());
  if (/\p{Script=Han}/u.test(text) && [...text].length >= 4 && [...text].length <= 40 && en) w.sentence(text, en);
};

// Sentences in which it is a word, and not only part of one: 学 isn't in 学生. Those with common words and about a dozen characters come first.
export async function sentencesWith(word: string): Promise<Example[]> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT text, en FROM sentences WHERE language=? AND text LIKE ? ORDER BY ABS(length(text)-11), rowid LIMIT 40", args: [LANG, `%${word}%`],
  });
  if (!rows.length) return [];
  const words = await segmentChinese(rows.map((r) => String(r.text)));
  const { uses } = await usage([...new Set(words.flat())], LANG, false);
  return rows.map((r, i) => ({ text: String(r.text), en: String(r.en), has: words[i].includes(word), rare: words[i].filter((w) => w !== word && !uses.has(w)).length }))
    .filter((r) => r.has).sort((a, b) => a.rare - b.rare).slice(0, 4).map(({ text, en }) => ({ text, en }));
}
