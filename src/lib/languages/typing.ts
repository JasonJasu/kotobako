// How people type a word without the right keyboard or without knowing its spelling. `npm run check:words` uses it to test that each of these finds the word.
export interface Typed { kind: "accents" | "kana" | "latin"; text: string }

const KANA: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o", か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko", さ: "sa", し: "shi", す: "su", せ: "se", そ: "so", た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no", は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho", ま: "ma", み: "mi", む: "mu", め: "me", も: "mo", や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro", わ: "wa", を: "o", ん: "n", が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go", ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do", ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo", ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
};
const RUSSIAN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};
const UKRAINIAN: Record<string, string> = { ...RUSSIAN, г: "h", ґ: "g", е: "e", є: "ye", и: "y", і: "i", ї: "yi", "'": "" };
const letters = (map: Record<string, string>, word: string) => [...word.toLowerCase()].map((c) => map[c] ?? c).join("");
const bare = (word: string) => word.normalize("NFD").replace(/\p{M}/gu, "");

// きんようび → kinyoubi, まって → matte
function romaji(kana: string): string | null {
  if (!/^[ぁ-ん]+$/.test(kana)) return null; // ー is typed in several ways
  const joined = kana.replace(/([しちじぢ])([ゃゅょ])/g, (_, a: string, b: string) => ({ し: "sh", ち: "ch", じ: "j", ぢ: "j" })[a]! + ({ ゃ: "a", ゅ: "u", ょ: "o" })[b]!)
    .replace(/([きぎにひびぴみり])([ゃゅょ])/g, (_, a: string, b: string) => KANA[a][0] + ({ ゃ: "ya", ゅ: "yu", ょ: "yo" })[b]!);
  const text = [...joined].map((c) => KANA[c] ?? c).join("").replace(/っ(?=ch)/g, "t").replace(/っ([a-z])/g, "$1$1");
  return /^[a-z]+$/.test(text) ? text : null;
}

export function typedAs(lang: string, { word, reading }: { word: string; reading: string | null }): Typed[] {
  const latin = (text: string | null | undefined): Typed[] => (text && /^[a-z ]+$/.test(text) ? [{ kind: "latin", text }] : []);
  switch (lang) {
    case "Japanese": {
      const kana = reading ?? word;
      return [...(kana !== word ? [{ kind: "kana" as const, text: kana }] : []), ...latin(romaji(kana))];
    }
    case "Chinese": return latin(bare((reading ?? "").toLowerCase().replaceAll("ü", "v")).replaceAll(" ", ""));
    case "Korean": return latin(reading);
    case "Russian": return latin(letters(RUSSIAN, word.toLowerCase().replace(/[ьъ](?=[еои])/g, "й")));
    case "Ukrainian": return latin(letters(UKRAINIAN, word.toLowerCase().replace(/й(?=о)/g, "й")));
    case "French": case "Spanish": return bare(word) === word ? [] : [{ kind: "accents", text: bare(word) }];
    case "German": { const text = word.replace(/[äöüß]/gi, (c) => ({ ä: "ae", ö: "oe", ü: "ue", Ä: "Ae", Ö: "Oe", Ü: "Ue" })[c] ?? "ss"); return text === word ? [] : [{ kind: "accents", text }]; }
    default: return [];
  }
}
