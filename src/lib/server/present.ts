// Adds what the screen shows beside the stored card: furigana and pitch accent.
import { getDB } from "./db";
import { getDictDB } from "./dictionaries";
import { pitchAccent } from "./lookup";
import { analyzeJapanese, isEnding, type JapaneseToken } from "./reading";
import { conjugate, type Kind } from "#lib/conjugate.ts";
import { toHiragana } from "#lib/romaji.ts";

export type Ruby = [text: string, reading: string | null][];
export interface SentenceToken { t: string; click: boolean; ruby: Ruby }

const HAN = /[\p{Script=Han}ヶ]/u;

// 食べ + たべ → 食(た)べ
export function ruby(text: string, reading: string | null | undefined): Ruby {
  if (!reading || !HAN.test(text)) return [[text, null]];
  const parts = text.match(/[\p{Script=Han}ヶ]+|[^\p{Script=Han}ヶ]+/gu)!;
  const pattern = parts.map((p) => (HAN.test(p) ? "(.+?)" : toHiragana(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("");
  const found = toHiragana(reading).match(new RegExp(`^${pattern}$`));
  if (!found) return [[text, toHiragana(reading)]];
  let n = 1;
  return parts.map((p) => [p, HAN.test(p) ? found[n++] : null]);
}

// Readings the analyzer gets wrong because it reads number and counter separately
const NUMBERS: Record<string, string> = {
  一人: "ひとり", 二人: "ふたり", 四人: "よにん", 七人: "しちにん", 四時: "よじ", 七時: "しちじ", 九時: "くじ", 四月: "しがつ", 七月: "しちがつ", 九月: "くがつ",
  二日: "ふつか", 三日: "みっか", 四日: "よっか", 五日: "いつか", 六日: "むいか", 七日: "なのか", 八日: "ようか", 九日: "ここのか", 十日: "とおか",
  一分: "いっぷん", 三分: "さんぷん", 四分: "よんぷん", 六分: "ろっぷん", 八分: "はっぷん", 一本: "いっぽん", 三本: "さんぼん", 六本: "ろっぽん", 八本: "はっぽん", 十本: "じゅっぽん",
  一匹: "いっぴき", 三匹: "さんびき", 六匹: "ろっぴき", 八匹: "はっぴき", 十匹: "じゅっぴき", 一杯: "いっぱい", 三杯: "さんばい", 一冊: "いっさつ", 八冊: "はっさつ", 十冊: "じゅっさつ",
  一回: "いっかい", 六回: "ろっかい", 八回: "はっかい", 十回: "じゅっかい", 一歳: "いっさい", 八歳: "はっさい", 二十歳: "はたち", 三百: "さんびゃく", 六百: "ろっぴゃく", 八百: "はっぴゃく", 三千: "さんぜん", 八千: "はっせん",
};

function correctReading(tokens: JapaneseToken[], i: number): string | null {
  const { surface_form: s, pos } = tokens[i];
  if (s === "日本") return "にほん";
  if (s === "間" && pos === "名詞" && ["は", "に", "、", "も", "ずっと"].includes(tokens[i + 1]?.surface_form)) return "あいだ";
  if (s === "降り" && ["雨", "雪"].includes(tokens[i - 2]?.surface_form)) return "ふり"; // not 降(お)りる
  return null;
}

// The card's own reading, also for its other forms: with 辛い read からい, 辛 in 辛すぎる is から
function ownReading(surface: string, basic: string, word: string, reading: string): string | null {
  if (surface === word) return reading;
  const [, stem, ending] = word.match(/^(.*\p{Script=Han})([\u3040-\u309F]+)$/u) ?? [];
  if (!stem || basic !== word || word.endsWith("来る") || !reading.endsWith(ending) || !surface.startsWith(stem)) return null;
  const rest = surface.slice(stem.length);
  return /^[\u3040-\u309F]*$/.test(rest) ? reading.slice(0, -ending.length) + rest : null;
}

// Splits a Japanese sentence into words with furigana. `own` fixes the reading of the card's word.
export async function annotate(text: string, own?: { word: string; reading: string | null }): Promise<SentenceToken[]> {
  const out: SentenceToken[] = [];
  const tokens = await analyzeJapanese(text);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    let surface = t.surface_form;
    let reading = correctReading(tokens, i) ?? t.reading ?? null;
    const isNumber = (x?: JapaneseToken) => x?.pos_detail_1 === "数";
    if (isNumber(t) && !isNumber(tokens[i - 1])) {
      const n = [3, 2].find((n) => NUMBERS[tokens.slice(i, i + n).map((x) => x.surface_form).join("")]);
      if (n) {
        surface = tokens.slice(i, i + n).map((x) => x.surface_form).join("");
        out.push({ t: surface, click: true, ruby: [[surface, NUMBERS[surface]]] });
        i += n - 1;
        continue;
      }
    }
    const content = !["助詞", "助動詞", "記号"].includes(t.pos) && t.pos_detail_1 !== "数" && /[\u3040-\u30FF\p{Script=Han}]/u.test(surface);
    if (own?.reading) reading = ownReading(surface, t.basic_form, own.word, own.reading) ?? reading;
    if (["動詞", "形容詞"].includes(t.pos)) {
      while (i + 1 < tokens.length && isEnding(tokens[i + 1])) {
        const next = tokens[++i];
        surface += next.surface_form;
        if (reading) reading += next.reading ?? next.surface_form;
      }
    }
    out.push({ t: surface, click: content && surface !== own?.word, ruby: ruby(surface, reading) });
  }
  return out;
}

// Other common readings with the same meaning: 故郷 is こきょう, and also ふるさと
async function alsoRead(word: string, reading: string): Promise<string[]> {
  const db = await getDictDB();
  const kana = toHiragana(reading);
  const variants = (await db.execute({ sql: "SELECT reading, entry_id FROM readings WHERE word=? ORDER BY rowid", args: [word] })).rows;
  const entries = (await db.execute({
    sql: `SELECT f.reading, e.id, e.senses, e.word_class FROM forms f JOIN entries e ON e.id=f.entry_id
          WHERE f.language='Japanese' AND f.form=? AND f.rank<10 ORDER BY f.rank, e.id`,
    args: [word],
  })).rows.map((r) => ({ id: r.id, reading: String(r.reading ?? word), word_class: r.word_class, sense: String(JSON.parse(String(r.senses))[0]).replace(/^\([^)]*\) /, "").split("; ").sort() }));
  const own = entries.find((e) => toHiragana(e.reading) === kana || variants.some((v) => v.entry_id === e.id && toHiragana(String(v.reading)) === kana));
  if (!own) return [];
  // Separate entries only count when their first meanings are the same, and there are enough words to tell.
  // 入る read いる is listed like はいる, but is only used inside set phrases.
  const same = own.sense.length > 1 && word !== "入る"
    ? entries.filter((e) => e.word_class === own.word_class && e.sense.join() === own.sense.join()) : [];
  const all = [...variants.filter((v) => v.entry_id === own.id).map((v) => String(v.reading)), ...same.map((e) => e.reading)];
  return all.filter((r, i) => toHiragana(r) !== kana && all.findIndex((x) => toHiragana(x) === toHiragana(r)) === i);
}

// How the deck's other cards for this word are read, so the front can say which one it isn't asking for
async function otherCards(card: { id?: string; deck_id?: string; word: string; reading: string | null }): Promise<string[]> {
  if (!card.id || !card.deck_id || !card.reading) return [];
  const { rows } = await getDB().execute({ sql: "SELECT DISTINCT reading FROM cards WHERE deck_id=? AND word=? AND id<>? AND reading IS NOT NULL", args: [card.deck_id, card.word, card.id] });
  return rows.map((r) => String(r.reading)).filter((r) => toHiragana(r) !== toHiragana(card.reading!));
}

export async function present<T extends { word: string; reading: string | null; language: string; examples: string[]; id?: string; deck_id?: string }>(card: T) {
  if (card.language !== "Japanese") return card;
  return {
    ...card,
    pitch: await pitchAccent(card.word, card.reading),
    also_read: card.reading && HAN.test(card.word) ? await alsoRead(card.word, card.reading) : [],
    other_cards: await otherCards(card),
    sentences: await Promise.all(card.examples.slice(0, 2).map((e) => annotate(e.split("\n")[0], card))),
  };
}

// What the ending must look like for the forms to come out right: 為る is a する verb, but isn't written like one
const ENDINGS: Partial<Record<Kind, RegExp>> = { suru: /する$/, kuru: /(来る|くる)$/, aru: /[あ有在]る$/, i: /い$/, ii: /([いよ]い|[良好善]い)$/, ichidan: /る$/, honorific: /る$/ };

// The type given by the dictionary: null when it has no table, undefined when the word isn't listed
async function listedKind(word: string, wordClass: string, kana: string): Promise<Kind | null | undefined> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT kind FROM conjugations WHERE word=? AND word_class=? ORDER BY reading<>?, rank, rowid LIMIT 1",
    args: [word, wordClass, kana],
  });
  return rows.length ? ((rows[0].kind as Kind) || null) : undefined;
}

// Which way a word conjugates, or null when it doesn't (or it isn't certain)
export async function conjugationKind(word: string, wordClass: string, reading = word): Promise<Kind | null> {
  const kana = toHiragana(reading);
  const listed = await listedKind(word, wordClass, kana);
  if (listed !== undefined) return listed && ENDINGS[listed]?.test(word) === false ? null : listed;

  // Not in the dictionary: go by how the word looks
  const last = (await analyzeJapanese(word)).at(-1);
  if (!last) return null;
  const type = last.conjugated_type ?? "";
  if (wordClass === "adjective") {
    if (type.endsWith("イイ") || /(^|[^わ])[良好善]い$|(かっこ|格好|気持ち|心地|都合|仲)いい$/.test(word)) return "ii";
    if (word.endsWith("い") && (type.startsWith("形容詞") || /(しい|ない|たい)$/.test(word)) && !/^(みたい|たいてい)$/.test(word)) return "i";
    if (last.pos_detail_1 === "形容動詞語幹" || word === "みたい") return "na";
    // Katakana words like カスタム and words like こういう only go before nouns
    return /[なのたるがきうだいぬし々然中製用]$|^[ァ-ヶー]+$/.test(word) ? null : "na";
  }
  if (wordClass !== "verb") return null;
  if (/(来る|^くる|てくる)$/.test(word) && !/出来る$/.test(word)) return "kuru";
  if (/(こ|さ|ゆ|な|か|す)する$/.test(word)) return "godan"; // not する verbs: 擦る
  // 愛する, 達する and 信ずる each follow rules of their own
  if (word.endsWith("する")) return /^\p{Script=Han}する$/u.test(word) && !/^[恋損]する$/.test(word) ? null : "suru";
  if (/(\p{Script=Han}|ん)ずる$/u.test(word) || (word.endsWith("得る") && kana.endsWith("うる"))) return null;
  if (/(^|[がにはも])(ある|有る|在る)$/.test(word)) return "aru";
  if (/(で|でも)ある$/.test(word)) return null;
  if (/(行く|いく|逝く|ゆく)$/.test(word) && type.includes("促音便")) return "iku";
  if (/[問請乞恋給]う$/.test(word)) return "tou";
  if (/(くださる|下さる|なさる|為さる|らっしゃる|おっしゃる|仰る|仰しゃる|ござる)$/.test(word)) return "honorific";
  if (word.endsWith("る")) {
    // Only verbs in -iru and -eru can be ichidan
    if (!/[いきしちにひみりぎじぢびぴえけせてねへめれげぜでべぺ]る$/.test(kana)) return /[\u3040-\u309F]る$/.test(kana) ? "godan" : null;
    if (/^いる$|過ぎる$|すぎる$|\p{Script=Han}[えけせてねへめれげぜでべぺ]る$/u.test(word)) return "ichidan";
    if (type.startsWith("一段")) return "ichidan";
    return type.startsWith("五段") ? "godan" : null;
  }
  return /[うくぐすつぬぶむ]$/.test(word) ? "godan" : null;
}

// 勉強 → 勉強する
async function takesSuru(word: string, reading: string, entryId?: number): Promise<boolean> {
  const db = await getDictDB();
  const kana = toHiragana(reading);
  const all = async (sql: string, ...args: (string | number)[]) => (await db.execute({ sql, args })).rows;
  const listed = await all("SELECT reading, rank FROM conjugations WHERE word=? AND word_class='noun' AND kind='suru'", word);
  const forms = await all("SELECT reading, rank, entry_id FROM forms WHERE language='Japanese' AND form=? ORDER BY rank, entry_id", word);
  if (listed.length) {
    const same = listed.filter((r) => r.reading === kana);
    const readThisWay = forms.filter((f) => toHiragana(String(f.reading ?? word)) === kana);
    // 一目 is いちもく, which takes する, and ひとめ, which doesn't
    if (!same.length) return !readThisWay.length;
    // Two words can share spelling and reading; a word's types are stored with the rank of its spelling
    const entry = forms.find((f) => f.entry_id === entryId) ?? readThisWay[0];
    return !entry || same.some((r) => r.rank === entry.rank);
  }
  // Dictionaries installed before word types were stored have none, so not finding one says nothing
  if (forms.length && (await all("SELECT 1 FROM conjugations LIMIT 1")).length) return false;
  return (await analyzeJapanese(word)).at(-1)?.pos_detail_1 === "サ変接続";
}

// Every form of a verb or adjective, with furigana
export async function conjugation(card: { word: string; reading: string | null; word_class: string; entry_id?: number }) {
  const suruNoun = card.word_class === "noun" && (await takesSuru(card.word, card.reading ?? card.word, card.entry_id));
  const word = suruNoun ? card.word + "する" : card.word;
  const kind = suruNoun ? "suru" : await conjugationKind(word, card.word_class, card.reading ?? word);
  if (!kind) return null;
  const reading = (card.reading ?? card.word) + (suruNoun ? "する" : "");
  const kana = conjugate(toHiragana(reading), kind);
  return conjugate(word, kind).map((f, i) => ({ name: f.name, yes: ruby(f.yes, kana[i].yes), no: f.no ? ruby(f.no, kana[i].no) : null }));
}
