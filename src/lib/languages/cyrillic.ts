// Russian and Ukrainian typed in Latin letters, in any of the usual ways: zdravstvuyte, zdravstvujte, zdravstvuĭte
import { combine, type Option } from "./spellings";

// What can be written for Latin letters. The first rule that fits counts, with what stands before and after it.
export type Rules = [latin: RegExp, ...options: Option[]][];
const either = (cyrillic: string, cost = 0): Option[] => cyrillic.split(" ").map((c, i) => [c, i ? cost || 1 : 0]);
export const rule = (latin: string, cyrillic: string, cost?: number): Rules[number] => [new RegExp(latin, "y"), ...either(cyrillic, cost)];

// One way of writing: š and sh, j and y, c and ts, x and kh
const same = (typed: string) => typed.toLowerCase().normalize("NFD").replace(/([scz])\u030C/g, "$1h").replace(/e\u0308/g, "yo").replace(/i\u0308/g, "yi").normalize("NFC")
  .replace(/[ĭj]/g, "y").normalize("NFD").replace(/\p{M}/gu, "").replace(/c(?!h)/g, "ts").replace(/x/g, "kh").replace(/w/g, "v").replace(/ɛ/g, "e").replace(/[ʹ’‘ʼ`´]/g, "'").replace(/[ʺ”“]/g, '"');

const CONSONANTS: Record<string, string> = { b: "б", v: "в", g: "г", d: "д", z: "з", k: "к", l: "л", m: "м", n: "н", p: "п", r: "р", s: "с", t: "т", f: "ф" };

// `soft`: the consonants that can have ь after them, which is hardly ever typed
export function cyrillic(typed: string, rules: Rules, soft: string): Option[] {
  const text = same(typed), parts: Option[][] = [];
  if (text.length > 40) return [];
  for (let at = 0; at < text.length;) {
    let options: Option[] | undefined, length = 1;
    for (const [latin, ...found] of rules) {
      latin.lastIndex = at;
      const m = latin.exec(text);
      if (m) { options = found; length = m[0].length; break; }
    }
    const letter = text[at];
    options ??= letter === " " || letter === "-" ? [[letter, 0]] : letter === "'" ? [["ь", 0], ["", 0.5], ["ъ", 0.5], ["'", 0.5]] : letter === '"' ? [["ъ", 0], ["'", 0.1], ["", 0.5]] : CONSONANTS[letter] ? [[CONSONANTS[letter], 0]] : undefined;
    if (!options) return [];
    at += length;
    // большой is typed bolshoy, and ночь noch
    if (/^(?:[^aeiouy'"]|$)/.test(text.slice(at))) options = options.flatMap(([c, cost]): Option[] => (soft.includes(c.at(-1) || " ") ? [[c, cost], [c + "ь", cost + 0.7]] : [[c, cost]]));
    parts.push(options);
  }
  return combine(parts).filter(([, cost]) => cost <= 3);
}
