// What a dictionary add-on is. Each language lists its own in src/lib/languages.
// `format` names the parser: "wiktionary", or one of the language's own
export type Source = { format: string; url: string; level?: number } | { format: string; repo: string; asset: RegExp };
export interface Pack {
  id: string;
  language: string;
  name: string;
  downloadMB: number;
  credit: string;
  extra?: boolean; // adds to a dictionary instead of being one
  sources: Source[];
}

// Wiktionary has the same format for every language
export const wiktionary = (language: string, downloadMB: number): Pack => ({
  id: `wiktionary-${language.toLowerCase()}`,
  language,
  name: "Wiktionary",
  downloadMB,
  credit: "Wiktionary via kaikki.org, CC BY-SA",
  sources: [{ format: "wiktionary", url: `https://kaikki.org/dictionary/${language}/kaikki.org-dictionary-${language}.jsonl.gz` }],
});
