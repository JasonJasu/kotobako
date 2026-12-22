export interface Token { t: string; click: boolean }

const WORD: Record<string, RegExp> = {
  // kanji (1-4) + optional okurigana (0-4) | kana run | anything else
  Japanese: /[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}[\u3040-\u309F]{0,4}|[\u3040-\u309F\u30A0-\u30FF]{1,6}|[^\u3040-\u30FF\u4E00-\u9FFF\uF900-\uFAFF]+/g,
  Chinese: /[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}|[^\u4E00-\u9FFF\uF900-\uFAFF]+/g,
  Korean: /[\uAC00-\uD7AF]+|[^\uAC00-\uD7AF]+/g,
};
const OTHER = /[\p{L}\p{M}'’-]{2,}|[^\p{L}\p{M}'’-]+|./gu;
const CLICKABLE: Record<string, RegExp> = {
  Japanese: /[\u3040-\u30FF\u4E00-\u9FFF]/,
  Chinese: /[\u4E00-\u9FFF]/,
  Korean: /[\uAC00-\uD7AF]/,
};

// Splits text into words that can be clicked. `known` words (from the dictionary) win over guesses.
export function tokenize(text: string, lang: string, ownWord = "", known: string[] = []): Token[] {
  const guess = (part: string): Token[] =>
    (part.match(WORD[lang] ?? OTHER) ?? []).map((t) => ({ t, click: t !== ownWord && (CLICKABLE[lang] ?? /\p{L}{2,}/u).test(t) }));
  const words = [...known, ownWord].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length || !["Japanese", "Chinese"].includes(lang)) return guess(text);
  const re = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    out.push(...guess(text.slice(last, m.index)), { t: m[0], click: m[0] !== ownWord });
    last = m.index + m[0].length;
  }
  return [...out, ...guess(text.slice(last))];
}
