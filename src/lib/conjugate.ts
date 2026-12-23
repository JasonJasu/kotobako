// Conjugation tables for Japanese verbs and adjectives.
export type Kind = "ichidan" | "godan" | "iku" | "tou" | "honorific" | "aru" | "suru" | "kuru" | "i" | "ii" | "na";
export interface Form { name: string; yes: string; no: string } // `no` is empty when the form isn't used

const ROWS: Record<string, string> = { う: "わいうえお", く: "かきくけこ", ぐ: "がぎぐげご", す: "さしすせそ", つ: "たちつてと", ぬ: "なにぬねの", ぶ: "ばびぶべぼ", む: "まみむめも", る: "らりるれろ" };
const TE: Record<string, string> = { う: "って", つ: "って", る: "って", く: "いて", ぐ: "いで", す: "して", ぬ: "んで", ぶ: "んで", む: "んで" };
const past = (te: string) => te.replace(/て$/, "た").replace(/で$/, "だ");

function verb(s: { a: string; i: string; te: string; ba: string; can: string; passive: string; causative: string; will: string; order: string; dictionary: string; not?: string }): Form[] {
  const not = s.not ?? s.a + "な";
  const ta = past(s.te);
  const ru = (name: string, form: string): Form => ({ name, yes: form, no: form.replace(/る$/, "ない") });
  return [
    { name: "Present", yes: s.dictionary, no: not + "い" },
    { name: "Past", yes: ta, no: not + "かった" },
    { name: "Polite", yes: s.i + "ます", no: s.i + "ません" },
    { name: "Polite past", yes: s.i + "ました", no: s.i + "ませんでした" },
    { name: "て form", yes: s.te, no: not + "くて" },
    { name: "Want to", yes: s.i + "たい", no: s.i + "たくない" },
    { name: "If (ば)", yes: s.ba, no: not + "ければ" },
    { name: "If, when (たら)", yes: ta + "ら", no: not + "かったら" },
    { name: "Let's", yes: s.will, no: "" },
    ...(s.can ? [ru("Can", s.can)] : []),
    ...(s.passive ? [ru("Passive", s.passive)] : []),
    ...(s.causative ? [ru("Make or let", s.causative)] : []),
    { name: "Command", yes: s.order, no: s.dictionary + "な" },
  ];
}

// `word` may be written in kanji or kana: only its ending changes
export function conjugate(word: string, kind: Kind): Form[] {
  const stem = word.slice(0, -1);
  if (kind === "ichidan") {
    return verb({ dictionary: word, a: stem, i: stem, te: stem + "て", ba: stem + "れば", can: stem + "られる", passive: stem + "られる", causative: stem + "させる", will: stem + "よう", order: /[くク]れる$|呉れる$/.test(word) ? stem : stem + "ろ" });
  }
  if (kind === "suru") {
    const s = word.replace(/する$/, "");
    return verb({ dictionary: word, a: s + "し", i: s + "し", te: s + "して", ba: s + "すれば", can: s + "できる", passive: s + "される", causative: s + "させる", will: s + "しよう", order: s + "しろ" });
  }
  if (kind === "kuru") {
    // Written with kanji, only the reading of 来 changes: 来る (くる), 来ない (こない), 来ます (きます)
    const kanji = word.endsWith("来る");
    const s = word.slice(0, -2);
    const [ko, ki, ku] = kanji ? ["来", "来", "来"] : ["こ", "き", "く"];
    return verb({ dictionary: word, a: s + ko, i: s + ki, te: s + ki + "て", ba: s + ku + "れば", can: s + ko + "られる", passive: s + ko + "られる", causative: s + ko + "させる", will: s + ko + "よう", order: s + ko + "い" });
  }
  if (kind === "i" || kind === "ii") {
    const s = kind === "ii" ? word.replace(/いい$/, "よい").slice(0, -1) : stem;
    return [
      { name: "Present", yes: word, no: s + "くない" },
      { name: "Past", yes: s + "かった", no: s + "くなかった" },
      { name: "Polite", yes: word + "です", no: s + "くないです" },
      { name: "Polite past", yes: s + "かったです", no: s + "くなかったです" },
      { name: "て form", yes: s + "くて", no: s + "くなくて" },
      { name: "If (ば)", yes: s + "ければ", no: s + "くなければ" },
      { name: "Adverb (-ly)", yes: s + "く", no: "" },
    ];
  }
  if (kind === "na") {
    return [
      { name: "Before a noun", yes: word + "な", no: word + "じゃない" },
      { name: "Present", yes: word + "だ", no: word + "じゃない" },
      { name: "Past", yes: word + "だった", no: word + "じゃなかった" },
      { name: "Polite", yes: word + "です", no: word + "じゃないです" },
      { name: "Polite past", yes: word + "でした", no: word + "じゃなかったです" },
      { name: "て form", yes: word + "で", no: word + "じゃなくて" },
      { name: "If", yes: word + "なら", no: word + "じゃなければ" },
      { name: "Adverb (-ly)", yes: word + "に", no: "" },
    ];
  }
  const row = ROWS[word.at(-1)!];
  if (!row) return [];
  const [a, i, , e, o] = [...row].map((k) => stem + k);
  const te = kind === "iku" ? stem + "って" : kind === "tou" ? word + "て" : stem + TE[word.at(-1)!];
  const forms = verb({
    dictionary: word, a, te, ba: e + "ば", will: o + "う",
    i: kind === "honorific" ? stem + "い" : i,
    order: kind === "honorific" ? stem + "い" : e,
    can: kind === "aru" ? "" : e + "る",
    passive: kind === "aru" ? "" : a + "れる",
    causative: kind === "aru" ? "" : a + "せる",
    not: kind === "aru" ? stem.replace(/[あ有在]$/, "") + "な" : undefined,
  });
  return kind === "aru" ? forms.filter((f) => f.name !== "Want to") : forms;
}
