// The 가나다 table: every consonant with every vowel. A block is worked out from its letters.
import type { LetterTable } from "../writing";

const CONSONANTS = "ㄱ ㄲ ㄴ ㄷ ㄸ ㄹ ㅁ ㅂ ㅃ ㅅ ㅆ ㅇ ㅈ ㅉ ㅊ ㅋ ㅌ ㅍ ㅎ".split(" "); // in the order of Unicode
const VOWELS = "ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ".split(" ");
const LATIN: Record<string, string> = {
  ㄱ: "g", ㄴ: "n", ㄷ: "d", ㄹ: "r", ㅁ: "m", ㅂ: "b", ㅅ: "s", ㅇ: "", ㅈ: "j", ㅊ: "ch", ㅋ: "k", ㅌ: "t", ㅍ: "p", ㅎ: "h", ㄲ: "kk", ㄸ: "tt", ㅃ: "pp", ㅆ: "ss", ㅉ: "jj",
  ㅏ: "a", ㅑ: "ya", ㅓ: "eo", ㅕ: "yeo", ㅗ: "o", ㅛ: "yo", ㅜ: "u", ㅠ: "yu", ㅡ: "eu", ㅣ: "i",
};

const block = (c: string, v: string) => String.fromCharCode(0xAC00 + CONSONANTS.indexOf(c) * 588 + VOWELS.indexOf(v) * 28);
const table = (title: string, about: string, consonants: string): LetterTable => {
  const rows = consonants.split(" "), columns = "ㅏ ㅑ ㅓ ㅕ ㅗ ㅛ ㅜ ㅠ ㅡ ㅣ".split(" ");
  return { title, about, heads: { columns, rows }, letters: rows.flatMap((c) => columns.map((v) => ({ letter: block(c, v), sound: LATIN[c] + LATIN[v] }))) };
};

export const syllableTables = [
  table("가나다 table", "The consonant on the left, the vowel on top. eo is ㅓ and eu is ㅡ; 시 sounds like shee.", "ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅅ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ"),
  table("With tight consonants", "The same, with ㄲ ㄸ ㅃ ㅆ ㅉ.", "ㄲ ㄸ ㅃ ㅆ ㅉ"),
];
