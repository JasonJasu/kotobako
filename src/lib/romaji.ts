// Romaji → hiragana (Hepburn, Kunrei and keyboard spellings), for search and typed answers.
const ROWS: Record<string, string> = {
  "": "あいうえお", k: "かきくけこ", s: "さしすせそ", t: "たちつてと", n: "なにぬねの", h: "はひふへほ", m: "まみむめも",
  y: "や ゆ よ", r: "らりるれろ", w: "わ   を", g: "がぎぐげご", z: "ざじずぜぞ", d: "だぢづでど", b: "ばびぶべぼ", p: "ぱぴぷぺぽ",
};
const KANA: Record<string, string> = { shi: "し", chi: "ち", tsu: "つ", fu: "ふ", ji: "じ", fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ", she: "しぇ", che: "ちぇ", je: "じぇ", ti: "ち", vu: "ゔ" };
for (const [c, row] of Object.entries(ROWS)) [..."aiueo"].forEach((v, i) => { if (row[i] !== " ") KANA[c + v] ??= row[i]; });
const SMALL: [string, string][] = [["a", "ゃ"], ["u", "ゅ"], ["o", "ょ"]];
for (const c of "knhmrgbp") for (const [v, y] of SMALL) KANA[`${c}y${v}`] = ROWS[c][1] + y;
for (const [c, k] of [["sh", "し"], ["sy", "し"], ["ch", "ち"], ["ty", "ち"], ["cy", "ち"], ["j", "じ"], ["jy", "じ"], ["zy", "じ"], ["dy", "ぢ"]]) {
  for (const [v, y] of SMALL) KANA[c + v] = k + y;
}

// Returns null when the text isn't romaji. `longO` is how to spell ō: とう or おお.
export function romajiToKana(text: string, longO = "う"): string | null {
  let s = text.toLowerCase().replace(/\s+/g, "").replace(/[ōô]/g, "o" + (longO === "お" ? "o" : "u")).replace(/[ūû]/g, "uu").replace(/ā/g, "aa").replace(/ē/g, "ei");
  let out = "";
  while (s) {
    if (/^n(?![aiueoy])/.test(s)) { out += "ん"; s = s.slice(s[1] === "'" ? 2 : 1); continue; }
    if (/^([^aiueon])\1|^tch/.test(s)) { out += "っ"; s = s.slice(1); continue; }
    if (s[0] === "-" && out) { out += "ー"; s = s.slice(1); continue; }
    const n = [3, 2, 1].find((n) => KANA[s.slice(0, n)] && s.length >= n);
    if (!n) return null;
    out += KANA[s.slice(0, n)];
    s = s.slice(n);
  }
  return out || null;
}

export const toHiragana = (s: string) => s.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const toKatakana = (s: string) => s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
