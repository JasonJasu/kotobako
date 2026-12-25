// How a word is said, for the engines that speak it.
import { toHiragana, toKatakana } from "../romaji";
import { pitchAccent } from "./pitch";

const VOWELS = ["あかさたなはまやらわがざだばぱゃぁゎ", "いきしちにひみりぎじぢびぴぃ", "うくすつぬふむゆるぐずづぶぷゅぅゔ", "えけせてねへめれげぜでべぺぇ", "おこそとのほもよろをごぞどぼぽょぉ"];
const vowel = (kana: string) => "あいうえお"[VOWELS.findIndex((v) => v.includes(kana.at(-1)!))];
const split = (kana: string) => toHiragana(kana).match(/.[ゃゅょぁぃぅぇぉゎ]?/gu) ?? [];

// Spells long vowels one way, so とうきょう, トーキョー and とおきょお compare equal
function sounds(morae: string[]): string {
  const out: string[] = [];
  for (const m of morae) {
    const before = out.length ? vowel(out.at(-1)!) : "";
    if (m === "ー" || (m === "う" && before === "お") || (m === "い" && before === "え")) out.push(before);
    else out.push(m.replace("を", "お").replace("づ", "ず").replace("ぢ", "じ"));
  }
  return out.join("");
}

// The phrases an engine makes of a word, and where the pitch falls (0 = it doesn't) if the word should be one phrase with that accent.
// `estimate` asks the engine, and `morae` gives the sounds of a phrase in hiragana.
export async function wayToSay<P>(word: string, reading: string | null, estimate: (text: string) => Promise<P[]>, morae: (phrase: P) => string[]): Promise<{ phrases: P[]; accent?: number }> {
  const kana = reading || (/^[\u3040-\u30FFー]+$/.test(word) ? word : null);
  if (!kana) return { phrases: await estimate(word) };

  const [accent] = (await pitchAccent(word, reading)) ?? [];
  // The engine reads the word itself best, unless it picks another reading: 上手 is じょうず or うわて
  for (const text of new Set([word, kana, toKatakana(kana)])) {
    const phrases = await estimate(text), said = phrases.flatMap(morae);
    if (sounds(said) !== sounds(split(kana))) continue;
    return { phrases, accent: accent !== undefined && accent <= said.length ? accent : undefined };
  }
  return { phrases: await estimate(kana) };
}
