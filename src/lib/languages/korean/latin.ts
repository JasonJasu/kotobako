// Korean typed in Latin letters: chingu, saranghaeyo. Letters change where two syllables meet (합니다 is hamnida), so for every
// pair of a final and a first consonant it is worked out how they are written together, and that is turned around.
import { combine, type Option } from "../spellings";

const FIRST = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"; // in the order of Unicode, like the next ones
const VOWELS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const LAST = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";

const ONSET: Record<string, string> = { ㄱ: "g", ㄲ: "kk", ㄴ: "n", ㄷ: "d", ㄸ: "tt", ㄹ: "r", ㅁ: "m", ㅂ: "b", ㅃ: "pp", ㅅ: "s", ㅆ: "ss", ㅇ: "", ㅈ: "j", ㅉ: "jj", ㅊ: "ch", ㅋ: "k", ㅌ: "t", ㅍ: "p", ㅎ: "h" };
const PAIRS: Record<string, string> = { ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" };
// How a final consonant sounds on its own
const CODA: Record<string, string> = Object.fromEntries([["k", "ㄱㄲㅋㄳㄺ"], ["n", "ㄴㄵㄶ"], ["t", "ㄷㅅㅆㅈㅊㅌㅎ"], ["l", "ㄹㄼㄽㄾㅀ"], ["m", "ㅁㄻ"], ["p", "ㅂㅍㅄㄿ"], ["ng", "ㅇ"], ["", " "]].flatMap(([sound, all]) => [...all].map((c) => [c, sound])));
const NASAL: Record<string, string> = { k: "ng", t: "n", p: "m" };
const HARD: Record<string, string> = { ㄱ: "k", ㄷ: "t", ㅈ: "ch", ㅂ: "p", ㅅ: "ss" }; // with ㅎ before it: 좋다 is jota

// How they are written together, the official way first. `i`: an i comes after them, as in 같이, gachi
function together(last: string, first: string, i: boolean): string[] {
  const sound = CODA[last], next = ONSET[first], plain = sound + next;
  if (first === "ㅇ") { // the final consonant moves on: 먹어 is meogeo
    if (last === "ㅇ" || last === " ") return [sound];
    if (last === "ㅎ") return [""];
    const [a, b] = PAIRS[last] ?? ` ${last}`, moved = b === "ㅎ" ? "" : i && b === "ㄷ" ? "j" : i && b === "ㅌ" ? "ch" : ONSET[b];
    if (a === " ") return [moved, sound];
    return b === "ㅎ" ? [ONSET[a], CODA[a], CODA[a] + "h"] : [CODA[a] + moved, plain];
  }
  const h = last === "ㅎ" ? "" : last === "ㄶ" ? "n" : last === "ㅀ" ? "l" : null;
  if (h !== null && HARD[first]) return [h + HARD[first], plain];
  if (last === "ㅎ" && first === "ㄴ") return ["nn", "n"];
  if (first === "ㅎ" && ["k", "t", "p"].includes(sound)) return [sound + "h", sound === "t" ? (last === "ㅈ" || i ? "ch" : "t") : sound];
  if ((first === "ㄴ" || first === "ㅁ") && NASAL[sound]) return [NASAL[sound] + next, plain];
  if (first === "ㄹ") {
    if (NASAL[sound]) return [NASAL[sound] + "n", sound + "r", sound + "l"];
    if (sound === "n" || sound === "l") return ["ll", sound + "r", sound === "n" ? "nn" : "l"];
    if (sound === "m" || sound === "ng") return [sound + "n", sound + "r"];
    return ["r", "l"];
  }
  if (first === "ㄴ" && sound === "l") return ["ll", "ln"];
  return [plain];
}

// The same however hard a consonant is written: k and g, t and d, p and b, ch and j, l and r
const loose = (s: string) => s.replace(/sh/g, "s").replace(/tch|ch|jj|j/g, "c").replace(/[gkq]/g, (c, at) => (s[at - 1] === "n" ? c : "k")).replace(/g/g, "k").replace(/d/g, "t").replace(/[bf]/g, "p").replace(/r/g, "l").replace(/([kctpsl])h+/g, "$1").replace(/([kctpsnm])\1+/g, "$1");

type Join = [last: string, first: string, written: string, cost: number];
const RARE = new Set("ㄳㄵㄽㄾㄿㄻㄼㄺㅋㅊㅍㅌㄲㅀㄷㅈ");
const table = (firsts: string, lasts: string, i: boolean) => {
  const found = new Map<string, Join[]>();
  for (const last of lasts) for (const first of firsts) together(last, first, i).forEach((written, n) => {
    const key = loose(written);
    found.set(key, [...(found.get(key) ?? []), [last, first, written, n * 0.5 + (RARE.has(last) ? 0.3 : 0)]]);
  });
  return found;
};
const START = table(FIRST, " ", false), MIDDLE = table(FIRST, LAST, false), BEFORE_I = table(FIRST, LAST, true);
const END = new Map<string, Join[]>();
for (const last of LAST) END.set(CODA[last], [...(END.get(CODA[last]) ?? []), [last, "", CODA[last], RARE.has(last) || last === "ㅎ" ? 0.3 : 0]]);
for (const [key, list] of [...END]) END.set(loose(key), list);

// What people write for a vowel, the official way first
const HEARD: [vowel: string, written: string][] = [
  ["ㅏ", "a ah"], ["ㅐ", "ae e ai"], ["ㅑ", "ya"], ["ㅒ", "yae"], ["ㅓ", "eo u o uh"], ["ㅔ", "e ae"], ["ㅕ", "yeo yu yo you yuh"], ["ㅖ", "ye e"], ["ㅗ", "o oh oo"], ["ㅘ", "wa"], ["ㅙ", "wae we"], ["ㅚ", "oe we wae"],
  ["ㅛ", "yo"], ["ㅜ", "u oo woo wu"], ["ㅝ", "wo weo"], ["ㅞ", "we"], ["ㅟ", "wi wee"], ["ㅠ", "yu yoo"], ["ㅡ", "eu u"], ["ㅢ", "ui eui"], ["ㅣ", "i ee yi"],
];
const WRITTEN = new Map<string, Option[]>();
for (const [vowel, all] of HEARD) all.split(" ").forEach((w, n) => WRITTEN.set(w, [...(WRITTEN.get(w) ?? []), [vowel, n ? 0.8 : 0]]));

// Every way to divide a row of vowels: aeyo is ae + yo, not a + e + yo
function divide(vowels: string): Option[][][] {
  if (!vowels) return [[]];
  return [...WRITTEN].flatMap(([written, options]) => (vowels.startsWith(written) ? divide(vowels.slice(written.length)).map((rest) => [options, ...rest]) : [])).sort((a, b) => a.length - b.length).slice(0, 4);
}

const block = (first: string, vowel: string, last: string) => String.fromCharCode(0xAC00 + FIRST.indexOf(first) * 588 + VOWELS.indexOf(vowel) * 28 + Math.max(0, LAST.indexOf(last)));

export function hangul(typed: string): Option[] {
  const text = typed.toLowerCase().normalize("NFD").replace(/o\u0306/g, "eo").replace(/u\u0306/g, "eu").replace(/[\u0300-\u036F'’`-]/g, "").trim();
  if (text.length > 40 || !/^[a-z ]+$/.test(text)) return [];
  if (text.includes(" ")) {
    const words = text.split(/ +/).map((w) => hangul(w).slice(0, 25));
    return words.every((w) => w.length) ? combine(words.flatMap((w, n) => (n ? [[[" ", 0]] as Option[], w] : [w]))) : [];
  }
  // Rows of vowels with the consonants between them. y and w belong to the vowel after them.
  const parts: string[] = text.match(/(?:[yw]*[aeiou]+h?(?![aeiouyw]|$)(?<!h)|[yw]*[aeiou]+)+|[^aeiouyw]+/g) ?? [];
  if (parts.join("") !== text) return [];
  const isVowel = (p?: string) => !!p && /[aeiou]/.test(p);
  if (!isVowel(parts[0])) { if (parts.length < 2) return []; } else parts.unshift("");
  if (isVowel(parts.at(-1))) parts.push("");

  // Written as the letters of all syllables in a row: first, vowel, last, first, vowel, last …
  const joins = (written: string, list?: Join[]): Option[] => (list ?? []).map(([last, first, w, cost]) => [last + first, cost + (w === written ? 0 : 0.5)]);
  let rows: Option[] = joins(parts[0], START.get(loose(parts[0]))).map(([both, cost]) => [both[1], cost]);
  for (let at = 1; at < parts.length; at += 2) {
    const next: Option[] = [];
    for (const vowels of divide(parts[at])) {
      // Between two vowels is ㅇ, or ㅎ that isn't heard: 좋아요
      const between: Option[] = [[" ㅇ", 0], ["ㅎㅇ", 0.4]], inside = vowels.flatMap((options, n): Option[][] => (n ? [between, options] : [options]));
      const end = at + 1 === parts.length - 1, after = parts[at + 1], i = /^(?:i|yeo|ee)/.test(parts[at + 2] ?? "");
      const last: Option[] = end ? (END.get(after) ?? END.get(loose(after)) ?? []).map(([c, , w, cost]) => [c, cost + (w === after ? 0 : 0.5)]) : joins(after, (i ? BEFORE_I : MIDDLE).get(loose(after)));
      next.push(...combine([rows, ...inside, last], 6000));
    }
    rows = next.sort((a, b) => a[1] - b[1]).slice(0, 6000);
  }
  return rows.filter(([, cost]) => cost <= 4).map(([letters, cost]) => [letters.replace(/(.)(.)(.)/gu, (_, first, vowel, last) => block(first, vowel, last)), cost]);
}
