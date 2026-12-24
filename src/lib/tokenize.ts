import { language } from "./languages";

export interface Token { t: string; click: boolean }

const OTHER = /[\p{L}\p{M}'’-]{2,}|[^\p{L}\p{M}'’-]+|./gu;
// Splits text into words that can be clicked. `known` words (from the dictionary) win over guesses.
export function tokenize(text: string, lang: string, ownWord = "", known: string[] = []): Token[] {
  const { pieces, letters, unspaced } = language(lang);
  const guess = (part: string): Token[] =>
    (part.match(pieces ?? OTHER) ?? []).map((t) => ({ t, click: t !== ownWord && ((pieces && letters) ?? /\p{L}{2,}/u).test(t) }));
  const words = [...known, ownWord].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length || !unspaced) return guess(text);
  const re = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    out.push(...guess(text.slice(last, m.index)), { t: m[0], click: m[0] !== ownWord });
    last = m.index + m[0].length;
  }
  return [...out, ...guess(text.slice(last))];
}
