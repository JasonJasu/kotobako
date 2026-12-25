// Finding Japanese words however they are typed: inflected, in Latin letters or misspelt.
import { getDictDB } from "#lib/server/dict-db.ts";
import { findEntries, isForm, listed, type EnglishMatch, type FoundWord } from "#lib/server/entries.ts";
import { romajiToKana, toHiragana, toKatakana } from "../romaji";
import { beforeTe, isMeant, wordsOf } from "./forms";
import { analyzeJapanese } from "./reading";

const LANG = "Japanese";

// What follows a noun that takes する, and an adjective with な, where the analysis doesn't see it: じゃんけんしました, にぎやかじゃなかったです
const AFTER_NOUN = /(?:する|すれば|しろ|せよ|し(?:た|て|ます|ました|ません|ない|なかった|よう|たら|たい|ている|てる)|でき(?:る|た|て|ない|ます|ません|なかった)|(?:じゃ|では)(?:ない|なかった|ありません)(?:です|でした)?|だ|です|だった|でした|だろう|でしょう)$/;

// 潤んだ → 潤む
// `typed` when someone looks it up, and not when it comes from a list of words
export async function baseForm(word: string, _guess = true, typed = false): Promise<string | null> {
  const known = await listed(word, LANG);
  if (known && !typed) return known;
  const [verb] = await wordsOf(word);
  if (known) return verb && (await isMeant(word, verb)) ? verb.word : known;
  const found = verb ?? (await beforeTe(word));
  if (found) return found.word;
  // Un-inflect the last word, dropping trailing endings and particles until something matches
  const tokens = await analyzeJapanese(word);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const stem = tokens.slice(0, i).map((t) => t.surface_form).join("");
    const { pos, pos_detail_1, basic_form, surface_form } = tokens[i];
    // 勉強する is listed as 勉強; trying that before the surface keeps 説明しました from finding 説明し
    const isSuru = tokens[i - 1]?.pos === "名詞" && ["する", "できる", "出来る"].includes(basic_form);
    for (const last of isSuru ? [basic_form, "", surface_form] : [basic_form, surface_form]) {
      if (last !== undefined && last !== "*" && (await isForm(stem + last, LANG))) return stem + last;
    }
    // Only endings may be dropped: 不審車 must not turn into 不審
    if (isSuru) continue;
    if (!["助詞", "助動詞"].includes(pos) && !(pos === "動詞" && ["非自立", "接尾"].includes(pos_detail_1))) break;
  }
  const noun = word.replace(AFTER_NOUN, "");
  return noun !== word && noun.length > 1 && (await isForm(noun, LANG)) ? noun : null;
}

// Other ways to read what was typed: konya may be こんや, though it looks like こにゃ, zu may be づ, and the o in kiotsukeru is を
async function otherReadings(query: string): Promise<string[]> {
  const at = [...query.toLowerCase().matchAll(/(?<=[a-zōūāē])n(?=[aiueoyāēōū])/g)].map((m) => m.index + 1).slice(0, 3), found = new Set<string>();
  for (let which = 0; which < 1 << at.length; which++) {
    const text = [...query].flatMap((c, i) => (at.some((a, n) => a === i && which & (1 << n)) ? ["'", c] : [c])).join("");
    for (const kana of [romajiToKana(text), romajiToKana(text, "お")]) for (const s of kana ? [kana, kana.replaceAll("ず", "づ"), kana.replaceAll("じ", "ぢ"), kana.replace(/(?<=.)ず/, "づ"), kana.replace(/(?<=.)ず(?!.*ず)/, "づ"), kana.replace(/(?<=.)お(?=.)/, "を")] : []) found.add(s);
  }
  const all = [...found], { rows } = await (await getDictDB()).execute({ sql: "SELECT DISTINCT form FROM forms WHERE language=? AND form IN (SELECT value FROM json_each(?))", args: [LANG, JSON.stringify(all)] });
  const known = new Set(rows.map((r) => String(r.form)));
  return all.filter((s) => known.has(s));
}

// Japanese words typed in Latin letters: neko, tabeta, rāmen
export async function searchRomaji(query: string): Promise<EnglishMatch[]> {
  const found = new Map<number, EnglishMatch>();
  const plain = [...new Set([romajiToKana(query), romajiToKana(query, "お")])].filter((k) => k !== null), others = await otherReadings(query);
  const first = others.length && !others.some((k) => plain.includes(k)) ? [...others, ...plain] : [...plain, ...others];
  for (const kana of new Set(first)) {
    for (const spelling of [kana, toKatakana(kana), toKatakana(kana).replace(/([オコソトノホモヨロゴゾドボポョ])ウ/g, "$1ー")]) {
      // kita is 来た, and 北
      for (const base of new Set([await baseForm(spelling, true, true), await listed(spelling, LANG)])) for (const e of (base && (await findEntries([base], LANG)).get(base)?.slice(0, 12)) || []) {
        if (!found.has(e.id)) found.set(e.id, { entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0], word_class: e.word_class, common: !!e.common });
      }
    }
  }
  return [...found.values()].sort((a, b) => Number(b.common) - Number(a.common)).slice(0, 16);
}

// Words that are read as what was typed, where it is a form of another word: した is from する, but 下 and 舌 may be meant
export async function readTheSame(typed: string, word: string): Promise<FoundWord[]> {
  if (!/^[\u3041-\u3096ー]+$/.test(typed) || typed === word) return [];
  const entries = (await findEntries([typed], LANG)).get(typed) ?? [];
  return entries.filter((e) => e.word !== word && (e.common || e.jlpt)).slice(0, 6).map((e) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] }));
}

// Which of these are easily typed for the word: the same but for a long or voiced sound (べんきょ, べんきょう), or for one kanji with the same reading (日本吾, 日本語)
export async function soundsLike(word: string, forms: string[]): Promise<Set<string>> {
  const plain = (kana: string) => toHiragana(kana).normalize("NFD").replace(/[\u3099\u309Aうーっ]/g, "").replace(/[ぁぃぅぇぉゃゅょゎ]/g, (c) => String.fromCodePoint(c.codePointAt(0)! + 1));
  const chars = [...word];
  const swapped = new Map<string, [string, string]>();
  for (const form of forms) {
    const other = [...form];
    const at = other.length === chars.length ? chars.flatMap((c, i) => (c === other[i] ? [] : [i])) : [];
    if (at.length === 1 && /^\p{Script=Han}{2}$/u.test(chars[at[0]] + other[at[0]])) swapped.set(form, [chars[at[0]], other[at[0]]]);
  }
  const readings = new Map<string, string[]>();
  const kanji = [...new Set([...swapped.values()].flat())].slice(0, 500);
  if (kanji.length) {
    const { rows } = await (await getDictDB()).execute({ sql: `SELECT literal, readings FROM kanji WHERE literal IN (${kanji.map(() => "?").join(",")})`, args: kanji });
    // Only the Chinese-derived readings, which are written in katakana
    for (const r of rows) readings.set(String(r.literal), String(r.readings).split("、").filter((x) => /^[\u30A1-\u30FA]/.test(x)));
  }
  return new Set(forms.filter((form) => {
    const pair = swapped.get(form);
    return pair ? readings.get(pair[0])?.some((r) => readings.get(pair[1])?.includes(r)) : plain(form) === plain(word);
  }));
}
