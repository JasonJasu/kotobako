// What a dictionary add-on is. Each language lists its own in src/lib/languages.
// `format` names the parser: "wiktionary", or one of the language's own
// `zip` names the files to read in a .zip: their lines belong together, and are read with a tab between them
export type Source = { format: string; url: string; level?: number; encoding?: string; zip?: string[] } | { format: string; repo: string; asset: RegExp };
export interface Pack {
  id: string;
  language: string;
  name: string;
  downloadMB: number;
  credit: string;
  extra?: boolean; // adds to a dictionary instead of being one
  levels?: boolean; // says how hard words are
  strokes?: boolean; // says how characters are written
  personal?: boolean; // may not be passed on, so a public preview leaves it out
  sources: Source[];
}

// How hard words are, for a language whose dictionary doesn't say. Its parser is called "levels".
export const levels = (language: string, name: string, credit: string, sources: Omit<Extract<Source, { url: string }>, "format">[], downloadMB = 1): Pack => ({
  id: `levels-${language.toLowerCase()}`, language, name, credit, downloadMB, extra: true, levels: true, sources: sources.map((s) => ({ format: "levels", ...s })),
});

// Wiktionary has the same format for every language
export const wiktionary = (language: string, downloadMB: number): Pack => ({
  id: `wiktionary-${language.toLowerCase()}`,
  language,
  name: "Wiktionary",
  downloadMB,
  credit: "Wiktionary via kaikki.org, CC BY-SA",
  sources: [{ format: "wiktionary", url: `https://kaikki.org/dictionary/${language}/kaikki.org-dictionary-${language}.jsonl.gz` }],
});

// Sentences for the words with too few examples. `pair` is how OPUS names the two languages: "de-en". English needs no translation, and takes only its own half.
export const sentences = (language: string, downloadMB: number, pair: string, translated = true): Pack => ({
  id: `${language.toLowerCase()}-sentences`, language, name: "Example sentences", downloadMB, extra: true, credit: "Tatoeba, through OPUS, CC BY 2.0",
  sources: [{ format: "sentences", url: `https://object.pouta.csc.fi/OPUS-Tatoeba/v2023-04-12/moses/${pair}.txt.zip`, zip: [...(translated ? [pair.split("-").find((l) => l !== "en")] : []), "en"].map((l) => `Tatoeba.${pair}.${l}`) }],
});
