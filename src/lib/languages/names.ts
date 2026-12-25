// Names that people learn like other words: countries, cities, feasts and planets. The dictionaries leave out most names.
// These are kept, and come first when typed in small letters: paris is the city, and not a form of pari, "bet".
import { findEntries, isForm, pointsTo, type FoundWord } from "#lib/server/entries.ts";

// Function declarations, because this file and the languages import each other
export function nameList(text: string): string[] { return text.trim().split(/\s*[,\n]\s*/).filter(Boolean); }
function bare(word: string): string { return word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); }

export interface Names {
  has(word: string): boolean;
  keeps(e: { word: string; pos: string }): boolean; // whether an entry of the dictionary is one of them
  typed(word: string, exact?: boolean): Promise<string | null>; // the name someone means. `exact` when a capital is meant as one, and isn't just the start of a sentence
  loose(word: string): string[]; // how a name typed without its capitals or accents may be written: etats-unis, new-york
  twins(word: string): Promise<FoundWord[]>; // the name beside the ordinary word, and the other way round
}

// `alsoWords` are ordinary words too, and mean those when typed in small letters: French mars is March before it is the planet
export function everydayNames(lang: string, names: string, alsoWords = ""): Names {
  const first = new Set(nameList(names)), also = new Set(nameList(alsoWords));
  const small = new Map([...first].map((name) => [name.toLowerCase(), name])), plain = new Map([...first].map((name) => [bare(name), name]));
  const inDictionary = async (name: string) => (await findEntries([name], lang)).get(name)?.find((e) => e.word === name);
  return {
    has: (word) => first.has(word) || also.has(word),
    keeps: ({ word, pos }) => pos === "name" && (first.has(word) || also.has(word)),
    async typed(word, exact = false) {
      let name = first.has(word) || (exact && also.has(word)) ? word : small.get(word.toLowerCase());
      if (!name && plain.has(bare(word)) && !(await isForm(word, lang)) && !(await isForm(word.toLowerCase(), lang))) name = plain.get(bare(word)); // peru, paques
      return name && (await inDictionary(name)) ? name : null;
    },
    loose(word) {
      const name = plain.get(bare(word)), parts = (keep: number) => word.toLowerCase().replace(/[\p{L}\p{M}'’]+/gu, (p, at) => (!at || p.length > keep ? p.charAt(0).toUpperCase() + p.slice(1) : p));
      return [...(name ? [name] : []), ...(/[\s-]/.test(word) ? [parts(0), parts(3)] : [])];
    },
    async twins(word) {
      const other = also.has(word) ? word.toLowerCase() : [...also].find((name) => name.toLowerCase() === word), entry = other && (await inDictionary(other));
      if (!entry) return [];
      const translation: string = JSON.parse(entry.senses)[0];
      return pointsTo(translation) ? [] : [{ entry_id: entry.id, word: entry.word, reading: entry.reading, translation }];
    },
  };
}
