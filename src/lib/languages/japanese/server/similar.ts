// Words that mean nearly the same, and opposites. WordNet groups words by meaning; JMdict's editors link some by hand.
import { getDictDB } from "#lib/server/dict-db.ts";
import { findEntries, type Entry } from "#lib/server/entries.ts";
import { toHiragana } from "../romaji";
import { OPPOSITES } from "./opposites";

// The meanings of one entry. Any spelling of it counts: たくさん is listed as 沢山. Words read differently are other words.
const MINE = `WITH mine AS (SELECT s.synset, MAX(s.weight) weight FROM synonyms s
            WHERE s.reading=? AND EXISTS (SELECT 1 FROM forms f WHERE f.language='Japanese' AND f.form=s.word AND f.entry_id=?) GROUP BY s.synset)`;

export interface SimilarWord { entry_id: number; word: string; reading: string | null; translation: string }
export interface Similar { words: SimilarWord[]; more: SimilarWord[]; opposites: SimilarWord[]; see_also: SimilarWord[] }

const FEW = 8, MORE = 16, CLOSE = 0.5, LOOSE = 0.3, OPPOSITE = 0.7;
const FILLER = new Set("to an the of in on for and or with one be is by at from as it esp etc something someone".split(" "));
export const terms = (text: string) => new Set(text.toLowerCase().replace(/\([^)]*\)/g, " ").split(/[^a-z]+/).filter((t) => t.length > 1 && !FILLER.has(t)));

export async function similarWords(entryId: number, reading: string | null, word: string): Promise<Similar> {
  const db = await getDictDB();
  const own = (await db.execute({ sql: "SELECT word, senses, word_class FROM entries WHERE id=?", args: [entryId] })).rows[0];
  if (!own) return { words: [], more: [], opposites: [], see_also: [] };
  const meaning = terms(JSON.parse(String(own.senses)).join(" "));

  const grouped = (await db.execute({
    sql: `${MINE}
          SELECT s.word, s.reading, SUM(sqrt(s.weight * mine.weight)) score FROM mine JOIN synonyms s ON s.synset=mine.synset GROUP BY s.word, s.reading`,
    args: [toHiragana(reading ?? word), entryId],
  })).rows as any[];
  const contrasts = (await db.execute({
    sql: `${MINE}
          SELECT s.word, s.reading, SUM(sqrt(s.weight * mine.weight)) score FROM mine JOIN contrasts c ON c.synset=mine.synset JOIN synonyms s ON s.synset=c.opposite GROUP BY s.word, s.reading`,
    args: [toHiragana(reading ?? word), entryId],
  })).rows as any[];
  const links = (await db.execute({ sql: "SELECT kind, word, reading FROM links WHERE entry_id=?", args: [entryId] })).rows as any[];
  // Opposites are usually noted on one of the two words only
  const back = (await db.execute({
    sql: `SELECT l.word, l.reading, e.word from_word, l.entry_id FROM links l JOIN entries e ON e.id=l.entry_id
          WHERE l.kind='antonym' AND EXISTS (SELECT 1 FROM forms f WHERE f.language='Japanese' AND f.form=l.word AND f.entry_id=?)`,
    args: [entryId],
  })).rows as any[];

  const everyday = OPPOSITES.flatMap(([a, b]) => [[a, b], [b, a]]).filter(([mine]) => mine.word === word || mine.word === own.word);

  const entries = await findEntries([...everyday.flat(), ...grouped, ...contrasts, ...links, ...back].flatMap((r) => [r.word, r.from_word ?? r.word]), "Japanese");
  const find = (w: string, r: string | null) => entries.get(w)?.find((e) => !r || toHiragana(e.reading ?? e.form) === toHiragana(r));
  const present = (e: Entry, sense?: string): SimilarWord => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: sense ?? JSON.parse(e.senses)[0] });

  // Only words that also share an English meaning, which weeds out the loose matches
  const scored = new Map<number, { entry: Entry; score: number; sense: string }>();
  function add(entry: Entry | undefined, score: number): boolean {
    if (!entry || entry.id === entryId || entry.word === word || entry.form === word) return true; // the same spelling is listed under Readings
    let shared = 0, best = 0, sense = "";
    const all = new Set<string>();
    for (const s of JSON.parse(entry.senses) as string[]) {
      const same = [...terms(s)].filter((t) => meaning.has(t));
      same.forEach((t) => all.add(t));
      if (same.length > best) { best = same.length; sense = s; }
    }
    shared = all.size;
    if (!shared) return false;
    const total = score * (1 + Math.min(shared, 4)) * (entry.common ? 1 : 0.3);
    if (total > (scored.get(entry.id)?.score ?? 0)) scored.set(entry.id, { entry, score: total, sense });
    return true;
  }
  for (const g of grouped) add(find(g.word, g.reading), Number(g.score));

  const opposites = new Map<number, SimilarWord>();
  for (const [mine, other] of everyday) {
    const e = find(other.word, other.reading);
    if (e && find(mine.word, mine.reading)?.id === entryId) opposites.set(e.id, present(e));
  }
  for (const l of links.filter((l) => l.kind === "antonym")) {
    const e = find(l.word, l.reading);
    if (e && e.id !== entryId) opposites.set(e.id, present(e));
  }
  for (const b of back) {
    if (find(b.word, b.reading)?.id !== entryId) continue; // meant another word with this spelling
    const e = entries.get(b.from_word)?.find((e) => e.id === b.entry_id);
    if (e && e.id !== entryId) opposites.set(e.id, present(e));
  }
  if (!opposites.size) {
    // WordNet's opposites are looser, so only strong matches among words learners meet
    const strong = contrasts.map((c) => ({ e: find(c.word, c.reading), score: Number(c.score) }))
      .filter((c) => c.e?.jlpt && c.e.word_class === own.word_class)
      .map((c) => ({ e: c.e!, score: (c.score * c.e!.jlpt!) / 3 })).filter((c) => c.score >= OPPOSITE).sort((a, b) => b.score - a.score);
    for (const { e } of strong.slice(0, 3)) opposites.set(e.id, present(e));
  }
  const seeAlso = new Map<number, SimilarWord>();
  for (const l of links.filter((l) => l.kind === "related")) {
    const e = find(l.word, l.reading);
    if (e && !opposites.has(e.id) && !add(e, 1)) seeAlso.set(e.id, present(e));
  }

  const ranked = [...scored.values()].filter((s) => s.score >= LOOSE && !opposites.has(s.entry.id)).sort((a, b) => b.score - a.score);
  let close = ranked.filter((s) => s.entry.common && s.score >= CLOSE).slice(0, FEW);
  if (!close.length) close = ranked.slice(0, 3);
  const show = (list: typeof ranked) => list.map((s) => present(s.entry, s.sense));
  return {
    words: show(close), more: show(ranked.filter((s) => !close.includes(s)).slice(0, MORE)),
    opposites: [...opposites.values()].slice(0, FEW), see_also: [...seeAlso.values()].slice(0, FEW),
  };
}
