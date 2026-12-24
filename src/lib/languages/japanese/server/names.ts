// People, places and other names, from an optional dictionary. They have their own table, so they stay out of ordinary searches.
import { getDictDB } from "#lib/server/dict-db.ts";
import type { WordData } from "#lib/server/lookup.ts";
import { romajiToKana, toHiragana } from "../romaji";
import { analyzeJapanese } from "./reading";

export interface Name { word: string; reading: string; meaning: string; kinds: string[]; usual: boolean }

const KINDS: Record<string, string> = {
  surname: "surname", given: "given name", fem: "female name", masc: "male name", person: "person", place: "place", station: "station",
  company: "company", organization: "organization", product: "product", work: "title", group: "group", serv: "service",
  char: "character", fict: "fictional", creat: "creature", dei: "deity", myth: "mythology", leg: "legend", relig: "religion",
  ev: "event", obj: "object", ship: "ship", doc: "document",
};

// Names written or read this way, the usual one first: 山田 is やまだ, rarely くまだ
export async function findNames(text: string, most = 30): Promise<Name[]> {
  if ([...text].length > 30 || /^[\u3040-\u30FF]$/.test(text)) return [];
  const latin = /^[\x20-\x7Eāēōūâêôû]+$/i.test(text);
  const sounds = latin ? [romajiToKana(text), romajiToKana(text, "お")].filter((s) => s !== null) : /^[\u3040-\u30FF]+$/.test(text) ? [toHiragana(text)] : [];
  if (latin && !sounds.length) return [];
  const db = await getDictDB();
  const { rows } = await db.execute({
    sql: `SELECT word, reading, kinds, meaning FROM names WHERE word=? ${sounds.length ? `OR sound IN (${sounds.map(() => "?").join(",")})` : ""} ORDER BY rowid LIMIT 300`,
    args: [text, ...sounds],
  });
  // A well-known name starts many others: 田中角栄, 田中町
  const uses = new Map<string, number>();
  const fame = async (word: string) => {
    if (!uses.has(word)) uses.set(word, Number((await db.execute({ sql: "SELECT COUNT(*) n FROM (SELECT 1 FROM names WHERE word>? AND word<? LIMIT 1000)", args: [word, word + "\uFFFF"] })).rows[0].n));
    return Math.log2(1 + uses.get(word)!);
  };
  const found = new Map<string, Name & { score: number }>();
  for (const r of rows) {
    const word = String(r.word), reading = String(r.reading);
    const kinds = String(r.kinds).split(",").flatMap((k) => KINDS[k] ?? []);
    const key = `${word}/${toHiragana(reading)}`;
    const seen = found.get(key);
    if (seen) {
      seen.kinds = [...new Set([...seen.kinds, ...kinds])];
      continue;
    }
    // The analyzer knows how well-known names are read, and which spellings are well known
    const tokens = await analyzeJapanese(word);
    const usual = toHiragana(tokens.map((t) => t.reading ?? t.surface_form).join("")) === toHiragana(reading);
    const known = tokens.length === 1 && tokens[0].pos_detail_1 === "固有名詞" && !!tokens[0].reading;
    found.set(key, { word, reading, meaning: String(r.meaning), kinds, usual, score: (usual ? (known ? 4 : 2) + (await fame(word)) : 0) + (kinds.includes("surname") ? 1 : 0) });
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, most).map(({ score, ...name }) => name);
}

// A name as a word that can be saved to a deck
export function nameCard(n: Name): Omit<WordData, "others"> {
  const meaning = n.kinds.length ? `${n.meaning} (${n.kinds.join(", ")})` : n.meaning;
  return {
    word: n.word, language: "Japanese", reading: n.reading, meaning, translation: meaning, examples: [], words: [],
    difficulty_hint: "intermediate", frequency_hint: "sometimes", word_class: "noun",
  };
}
