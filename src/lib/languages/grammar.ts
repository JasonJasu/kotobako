// Grammar points, which each language lists in a file of its own.
// Each line: pattern | meaning | how to form it | example | example. Brackets mark the pattern: 食べ[ています]。=translation
export interface GrammarPoint { pattern: string; level: number; meaning: string; form: string; examples: { text: string; key: string; at: number; en: string }[] }

export const grammarPoints = (levels: Record<number, string>): GrammarPoint[] => Object.entries(levels).flatMap(([level, lines]) => lines.trim().split("\n").map((line) => {
  const [pattern, meaning, form, ...examples] = line.split("|");
  return {
    pattern, meaning, form, level: Number(level),
    examples: examples.map((e) => {
      const [marked, en] = e.split("=");
      const [, before, key, after] = marked.match(/^(.*)\[(.+)\](.*)$/)!;
      return { text: before + key + after, key, at: before.length, en };
    }),
  };
}));

export const grammarCard = (p: GrammarPoint, language: string, easiest: boolean) => ({
  word: p.pattern, language, reading: null,
  meaning: `${p.meaning}\n${p.form}`, translation: p.meaning,
  examples: p.examples.map((e) => `${e.text}\n${e.en}`), words: [],
  difficulty_hint: easiest ? "beginner" : "intermediate", frequency_hint: "common", word_class: "grammar",
});
