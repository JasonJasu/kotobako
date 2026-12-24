// Ready-made decks: the words of a level, or else the words used most, by a list of them or in the dictionary's example sentences.
import { language } from "#lib/languages/index.ts";
import { getDictDB, type Example } from "./dict-db";
import { findEntries, keep, pointsTo, usedWords } from "./entries";
import { breathe, gradedWords } from "./levels";
import { findBaseForm } from "./lookup";

export interface Starter { level: number; words: number; name: string; label: string }
export type StarterWord = { id: number; word: string };

const BANDS = [[1, 250], [251, 500], [501, 1000], [1001, 2000]];
const FEW = 1000, MANY = 10_000; // entries with examples needed for the first two, and for the others

async function bands(lang: string) {
  if ((await usedWords(lang, 1)).length) return BANDS;
  const { n } = (await (await getDictDB()).execute({
    sql: "SELECT COUNT(*) n FROM (SELECT 1 FROM entries WHERE pack IN (SELECT id FROM packs WHERE language=?) AND examples<>'[]' LIMIT ?)", args: [lang, MANY],
  })).rows[0];
  return BANDS.slice(0, Number(n) >= MANY ? 4 : Number(n) >= FEW ? 2 : 0);
}

export async function starters(lang: string): Promise<Starter[]> {
  const graded = await gradedWords(lang);
  if (!graded.length) return (await bands(lang)).map(([from, to], i) => ({ level: i + 1, words: to - from + 1, name: `${lang} words ${from}–${to}`, label: `Words ${from}–${to}` }));
  const { deck, list } = language(lang).levels!;
  return list.map(([level, label]) => ({ level, label, words: graded.filter((w) => w.level === level).length })).filter((s) => s.words)
    .map(({ level, label, words }) => ({ level, words, name: [deck, label].filter(Boolean).join(" "), label: `${label} · ${words} words` }));
}

// Easiest or most useful first
export async function starterWords(lang: string, level: number): Promise<StarterWord[]> {
  const graded = await gradedWords(lang);
  if (graded.length) return graded.filter((w) => w.level === level);
  const [from, to] = BANDS[level - 1];
  return (await mostUsed(lang)).slice(from - 1, to);
}

// The words of a language in steps to work through, for the bars on Progress
export async function wordSteps(lang: string): Promise<{ about: string; steps: { label: string; words: string[] }[] }> {
  const graded = await gradedWords(lang);
  if (!graded.length) {
    const steps = await bands(lang), words = steps.length ? await mostUsed(lang) : [];
    const about = (await usedWords(lang, 1)).length ? "The words used most." : "The words used most in the dictionary's example sentences.";
    return { about, steps: steps.map(([from, to]) => ({ label: `${from}–${to}`, words: words.slice(from - 1, to).map((w) => w.word) })).filter((s) => s.words.length) };
  }
  const { about, list } = language(lang).levels!;
  return { about, steps: list.map(([level, label]) => ({ label, words: graded.filter((w) => w.level === level).map((w) => w.word) })).filter((s) => s.words.length) };
}

const mostUsed = (lang: string) => keep<StarterWord[]>("used", lang, async () => {
  const listed = await usedWords(lang, 6000);
  return listed.length ? worthLearning(listed, lang) : worthLearning(await usedInExamples(lang), lang);
});

async function usedInExamples(lang: string): Promise<string[]> {
  const db = await getDictDB();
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
  return [...uses].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, BANDS.at(-1)![1] * 2);
}

async function worthLearning(ranked: string[], lang: string): Promise<StarterWord[]> {
  const entries = await findEntries(ranked, lang);
  // "Wenn" is only the first word of a sentence, while Morgen and morgen are two words
  const isSmallWord = (word: string) => ["other", "expression"].includes(entries.get(word)?.[0].word_class ?? "");
  return ranked.flatMap((word): StarterWord[] => {
    const entry = entries.get(word)?.[0];
    if (!entry) return [];
    if (word !== word.toLowerCase() && isSmallWord(word.toLowerCase())) return [];
    return isWorthLearning(word, entry.word_class, JSON.parse(entry.senses)[0]) ? [{ id: entry.id, word }] : [];
  });
}

// Leaves out letters, short forms, names, words that only point at another one, and rude ones
function isWorthLearning(word: string, wordClass: string, sense: string): boolean {
  return !(/^\p{Script=Latin}$/u.test(word) && wordClass === "noun") && !/^-|-$|n['’]t$|['’](ll|ve|re|s|d|m)$|^([lmtsnj]|qu)['’]/i.test(word)
    && !/\b(letter|abbreviation|initialism|contraction|symbol)\b/i.test(sense) && !/^\([^)]*\b(vulgar|offensive|slur|derogatory|obsolete|archaic|dated)\b/.test(sense)
    && !/^\p{Lu}[\p{L} ,-]+ \((an?|the) /u.test(sense) && !pointsTo(sense)
    && !/^(?:\p{L}+ )?(?:accusative|dative|genitive|nominative|neuter|feminine|masculine|plural|inflection)\b[^:]* of /iu.test(sense);
}
