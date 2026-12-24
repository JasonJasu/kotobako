// Ready-made decks: the words of a level, or else the words used most in the dictionary's example sentences.
import { language } from "#lib/languages/index.ts";
import { getDictDB, type Example } from "./dict-db";
import { findEntries, pointsTo } from "./entries";
import { findBaseForm } from "./lookup";

export interface Starter { level: number; words: number; name: string; label: string }
export type StarterWord = { id: number; word: string };

const BANDS = [[1, 250], [251, 500], [501, 1000], [1001, 2000]];
const FEW = 1000, MANY = 10_000; // entries with examples needed for the first two, and for the others

export async function starters(lang: string): Promise<Starter[]> {
  const db = await getDictDB();
  if (language(lang).levels) {
    const { rows } = await db.execute({ sql: "SELECT jlpt level, COUNT(*) words FROM entries WHERE language=? AND jlpt IS NOT NULL GROUP BY jlpt ORDER BY jlpt DESC", args: [lang] });
    return rows.map((r) => ({ level: Number(r.level), words: Number(r.words), name: `JLPT N${r.level}`, label: `N${r.level} · ${r.words} words` }));
  }
  const { n } = (await db.execute({ sql: "SELECT COUNT(*) n FROM (SELECT 1 FROM entries WHERE pack IN (SELECT id FROM packs WHERE language=?) AND examples<>'[]' LIMIT ?)", args: [lang, MANY] })).rows[0];
  return BANDS.slice(0, Number(n) >= MANY ? 4 : Number(n) >= FEW ? 2 : 0)
    .map(([from, to], i) => ({ level: i + 1, words: to - from + 1, name: `${lang} words ${from}–${to}`, label: `Words ${from}–${to}` }));
}

// Easiest or most useful first
export async function starterWords(lang: string, level: number): Promise<StarterWord[]> {
  if (language(lang).levels) {
    const { rows } = await (await getDictDB()).execute({
      sql: "SELECT id, word FROM entries WHERE language=? AND jlpt=? ORDER BY common DESC, json_array_length(examples) DESC, id", args: [lang, level],
    });
    return rows.map((r) => ({ id: Number(r.id), word: String(r.word) }));
  }
  const [from, to] = BANDS[level - 1];
  return (await mostUsed(lang)).slice(from - 1, to);
}

const breathe = () => new Promise((r) => setImmediate(r)); // let other requests through

let counted: { key: string; words: StarterWord[] } | null = null;
async function mostUsed(lang: string): Promise<StarterWord[]> {
  const db = await getDictDB();
  const key = `${lang}/${(await db.execute({ sql: "SELECT MAX(installed_at) t FROM packs WHERE language=?", args: [lang] })).rows[0].t}`;
  if (counted?.key === key) return counted.words;

  // In how many sentences each word is, however often it is in one
  const seen = new Map<string, number>(), read = new Set<string>();
  const { explainsItself } = language(lang);
  for (let last = 0, rows; ; ) {
    rows = (await db.execute({ sql: "SELECT id, examples FROM entries WHERE language=? AND id>? AND examples<>'[]' ORDER BY id LIMIT 2000", args: [lang, last] })).rows;
    if (!rows.length) break;
    last = Number(rows.at(-1)!.id);
    for (const r of rows) for (const { text, en } of JSON.parse(String(r.examples)) as Example[]) {
      // The same sentence can be under several words. Lists of related words and titles of books have no translation.
      const start = text.slice(0, 40);
      if (read.has(start) || (!en && !explainsItself) || /^[\p{L} -]+(nym|term)s?:|\bpages? \d/iu.test(text)) continue;
      read.add(start);
      const words = [...text.matchAll(/(^|[.!?:„“"«»]\s*)?(\p{L}[\p{L}\p{M}'’-]*)/gu)].map(([, first, w]) => (first !== undefined ? w.toLowerCase() : w));
      for (const w of new Set(words)) seen.set(w, (seen.get(w) ?? 0) + 1);
    }
    await breathe();
  }
  const uses = new Map<string, number>();
  const forms = [...seen].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 12_000);
  for (const [i, [form, n]] of forms.entries()) {
    const base = await findBaseForm(form, lang, false);
    if (base) uses.set(base, (uses.get(base) ?? 0) + n);
    if (i % 50 === 0) await breathe();
  }
  const ranked = [...uses].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, BANDS.at(-1)![1] * 2);
  const entries = await findEntries(ranked, lang);
  // "Wenn" is only the first word of a sentence, while Morgen and morgen are two words
  const isSmallWord = (word: string) => ["other", "expression"].includes(entries.get(word)?.[0].word_class ?? "");
  const words = ranked.flatMap((word): StarterWord[] => {
    const entry = entries.get(word)![0];
    if (word !== word.toLowerCase() && isSmallWord(word.toLowerCase())) return [];
    return isWorthLearning(word, entry.word_class, JSON.parse(entry.senses)[0]) ? [{ id: entry.id, word }] : [];
  });
  counted = { key, words };
  return words;
}

// Leaves out letters, short forms, names, words that only point at another one, and rude ones
function isWorthLearning(word: string, wordClass: string, sense: string): boolean {
  return !(/^\p{Script=Latin}$/u.test(word) && wordClass === "noun") && !/^-|-$|n['’]t$|['’](ll|ve|re|s|d|m)$|^([lmtsnj]|qu)['’]/i.test(word)
    && !/\b(letter|abbreviation|initialism|contraction|symbol)\b/i.test(sense) && !/^\([^)]*\b(vulgar|offensive|slur|derogatory|obsolete|archaic|dated)\b/.test(sense)
    && !/^\p{Lu}[\p{L} ,-]+ \((an?|the) /u.test(sense) && !pointsTo(sense)
    && !/^(?:\p{L}+ )?(?:accusative|dative|genitive|nominative|neuter|feminine|masculine|plural|inflection)\b[^:]* of /iu.test(sense);
}
