// Chinese words typed in pinyin: pengyou, péng you, peng2 you, nv
import { getDictDB } from "#lib/server/dict-db.ts";
import { findEntries, keep, usage, type EnglishMatch } from "#lib/server/entries.ts";
import { joined, sameTones, typedPinyin, withoutTones } from "./tones";

const LANG = "Chinese";

// The dictionary doesn't say which words are common, but common words start many others: 吃, 吃饭, 吃惊…
export async function commonness(words: string[]): Promise<number[]> {
  const db = await getDictDB();
  const points = [];
  for (const word of words) {
    const { n } = (await db.execute({
      sql: "SELECT COUNT(*) n FROM (SELECT 1 FROM forms WHERE language=? AND form>=? AND form<? LIMIT 200)",
      args: ["Chinese", word, word + "\uFFFF"],
    })).rows[0];
    points.push(Math.log2(Number(n) + 1) * 4);
  }
  return points;
}

// ── Pinyin ──────────────────────────────────────────────────────────────

// Every reading without its tones → the entries that have it
const readings = () => keep("pinyin", LANG, async () => {
  const { rows } = await (await getDictDB()).execute({ sql: "SELECT entry_id, reading FROM forms WHERE language=?", args: [LANG] });
  const ids = new Map<string, number[]>();
  for (const r of rows) {
    const key = withoutTones(joined(String(r.reading))), list = ids.get(key), id = Number(r.entry_id);
    if (!list) ids.set(key, [id]);
    else if (!list.includes(id)) list.push(id);
  }
  return ids;
});

export async function searchPinyin(query: string): Promise<EnglishMatch[]> {
  if (!/^[\p{Script=Latin}\p{M}1-5:'’ -]+$/u.test(query)) return [];
  const typed = typedPinyin(query), known = await readings(), plain = withoutTones(typed);
  const ids = new Set([plain, plain.replace(/(?<=[nl])u(?![oan])/g, "v")].flatMap((p) => known.get(p) ?? [])); // nuren: 女人 is nǚ rén
  if (!ids.size) return [];
  const db = await getDictDB();
  const words = (await db.execute({ sql: "SELECT DISTINCT word FROM entries WHERE id IN (SELECT value FROM json_each(?))", args: [JSON.stringify([...ids])] })).rows.map((r) => String(r.word));
  const entries = await findEntries(words, LANG), { uses } = await usage(words, LANG, false);
  const all = words.flatMap((w) => entries.get(w)!.map((e, i) => ({ e, i }))).filter(({ e }, at, list) => ids.has(e.id) && list.findIndex((x) => x.e.id === e.id) === at);
  const toned = all.filter(({ e }) => sameTones(typed, String(e.reading)));
  // 的 is common, but not as dì, so other readings than the usual one count for less
  const found = (toned.length ? toned : all).map(({ e, i }) => ({ e, i, used: (uses.get(e.word) ?? 0) / (i ? 50 : 1) })).sort((a, b) => b.used - a.used || a.i - b.i).slice(0, 60);
  const common = await commonness(found.map(({ e }) => e.word));
  return found.map((f, n) => ({ ...f, common: common[n] })).sort((a, b) => b.used - a.used || a.i - b.i || b.common - a.common)
    .filter(({ e }, n, list) => list.findIndex((x) => x.e.word === e.word && x.e.reading!.toLowerCase() === e.reading!.toLowerCase()) === n).slice(0, 20).map(({ e }) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0], word_class: e.word_class, common: !!e.common }));
}
