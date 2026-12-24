// Chinese: words without spaces between them, and pinyin.
import { getDictDB } from "#lib/server/dict-db.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { findEntries } from "#lib/server/entries.ts";
import { levels } from "#lib/server/packs.ts";
import type { Character, CharacterWord, LanguageRules } from "../server";
import { GRAMMAR } from "./grammar";
import { strokeOrder, traditionalStrokes } from "./strokes";
import { USUAL } from "./usual";

const MAX_WORD = 8;
const MAX_JOIN = 3;
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });

// Splits text into dictionary words
async function segmentChinese(texts: string[]): Promise<string[][]> {
  const segments = texts.map((t) => (t.match(/\p{Script=Han}+/gu) ?? []).flatMap((run) => [...segmenter.segment(run)].map((s) => s.segment)));
  // Segments the dictionary doesn't have (很好) are split into the longest words it does have
  const candidates = new Set<string>();
  for (const s of segments.flat()) {
    const chars = [...s];
    chars.forEach((_, i) => { for (let n = 1; n <= MAX_WORD && i + n <= chars.length; n++) candidates.add(chars.slice(i, i + n).join("")); });
  }
  // and neighbours that form one word (图书 + 馆) are joined
  for (const list of segments) list.forEach((_, i) => { for (let n = 2; n <= MAX_JOIN && i + n <= list.length; n++) candidates.add(list.slice(i, i + n).join("")); });
  const known = await existing([...candidates]);
  const joined = segments.map((list) => {
    const out: string[] = [];
    for (let i = 0; i < list.length;) {
      let n = Math.min(MAX_JOIN, list.length - i);
      while (n > 1 && !known.has(list.slice(i, i + n).join(""))) n--;
      out.push(list.slice(i, i + n).join(""));
      i += n;
    }
    return out;
  });
  return joined.map((list) => list.flatMap((s) => {
    if (known.has(s)) return [s];
    const chars = [...s];
    const out: string[] = [];
    for (let i = 0; i < chars.length;) {
      let n = Math.min(MAX_WORD, chars.length - i);
      while (n > 1 && !known.has(chars.slice(i, i + n).join(""))) n--;
      out.push(chars.slice(i, i + n).join(""));
      i += n;
    }
    return out;
  }));
}

async function existing(forms: string[]): Promise<Set<string>> {
  const db = await getDictDB();
  const found = new Set<string>();
  for (let i = 0; i < forms.length; i += 500) {
    const chunk = forms.slice(i, i + 500);
    const { rows } = await db.execute({
      sql: `SELECT DISTINCT form FROM forms WHERE language='Chinese' AND form IN (${chunk.map(() => "?").join(",")})`,
      args: chunk,
    });
    for (const r of rows) found.add(String(r.form));
  }
  return found;
}

// What single characters mean and how they are read
async function characters(text: string): Promise<Character[]> {
  const list = [...new Set(text.match(/\p{Script=Han}/gu) ?? [])], found = await findEntries(list, "Chinese");
  const db = await getDictDB();
  const drawn = (await db.execute({ sql: "SELECT literal, json_array_length(paths) n FROM strokes WHERE language=? AND literal IN (SELECT value FROM json_each(?))", args: ["Chinese", JSON.stringify(list)] })).rows;
  const strokes = new Map(drawn.map((r) => [r.literal, Number(r.n)]));
  // Other ways to write them: 发 is 發 or 髮 in traditional Chinese
  const ids = [...found].flatMap(([literal, entries]) => entries.filter((e) => e.word === literal).map((e) => e.id));
  const traditional = (await db.execute({
    sql: "SELECT DISTINCT e.word, f.form FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language=? AND length(f.form)=1 AND f.rank<10 AND f.form<>e.word AND f.entry_id IN (SELECT value FROM json_each(?)) ORDER BY f.rank, e.id",
    args: ["Chinese", JSON.stringify(ids)],
  })).rows;
  return list.flatMap((literal) => {
    const entries = (found.get(literal) ?? []).slice(0, 3);
    if (!entries.length) return [];
    return [{ literal, meanings: entries.flatMap((e) => JSON.parse(e.senses).slice(0, 3)).join(", "), readings: [...new Set(entries.map((e) => e.reading))].join("、"), strokes: strokes.get(literal), written: [
      { label: "Traditional", characters: traditional.filter((r) => r.word === literal).map((r) => String(r.form)) },
      { label: "Simplified", characters: [...new Set(entries.map((e) => e.word))].filter((word) => word !== literal) },
    ].filter((w) => w.characters.length) }];
  });
}

// Words with a character in them. Those that many longer words start with are the common ones.
async function wordsWith(literal: string): Promise<CharacterWord[]> {
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT DISTINCT word FROM entries WHERE pack='cc-cedict' AND word LIKE ? AND length(word) BETWEEN 2 AND 3 LIMIT 400", args: [`%${literal}%`],
  });
  // 學 is only in the traditional spelling of words
  const traditional = (await (await getDictDB()).execute({
    sql: "SELECT DISTINCT f.form FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language=? AND f.form LIKE ? AND length(f.form) BETWEEN 2 AND 3 AND e.word NOT LIKE ? LIMIT 400", args: ["Chinese", `%${literal}%`, `%${literal}%`],
  })).rows;
  const words = [...new Set([...rows.map((r) => String(r.word)), ...traditional.map((r) => String(r.form))])], points = await commonness(words), found = await findEntries(words, "Chinese");
  return words.map((word, i) => ({ word, points: points[i] })).sort((a, b) => b.points - a.points).slice(0, 24).map(({ word }) => {
    const e = found.get(word)![0];
    return { id: e.id, word, reading: e.reading, translation: JSON.parse(e.senses)[0] };
  });
}

// The dictionary doesn't say which words are common, but common words start many others: 吃, 吃饭, 吃惊…
async function commonness(words: string[]): Promise<number[]> {
  const db = await getDictDB();
  const points = [];
  for (const word of words) {
    const { n } = (await db.execute({
      sql: "SELECT COUNT(*) n FROM (SELECT 1 FROM forms WHERE language=? AND form>=? AND form<? LIMIT 200)",
      args: ["Chinese", word, word + "\uFFFF"],
    })).rows[0];
    points.push(Math.log2(Number(n) + 1) * 4);
  }
  return points;
}

const cedict: Parser = (line, w) => {
  const m = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/);
  if (!m) return;
  const [, traditional, simplified, pinyin, defs] = m;
  const senses = defs.split("/").filter((d) => d && !d.startsWith("CL:"));
  if (!senses.length) return;
  const reading = pinyin.split(" ").map(toneMark).join(" ");
  // Names and bound or literary uses are rarely the meaning someone is looking for
  const rank = /^[A-Z]/.test(pinyin) || /^(surname|variant of|old variant|archaic|used in)/.test(senses[0]) ? 10
    : /^\((bound form|literary|archaic|old)/.test(senses[0]) ? 5 : 0;
  const usual = USUAL.get(`${simplified} ${reading}`);
  const first = !!usual && !w.plain.has(simplified) && [undefined, traditional].includes(usual.traditional);
  if (first) w.plain.add(simplified);
  if (first && usual.meaning) senses.unshift(usual.meaning);
  w.entry({
    word: simplified,
    wordClass: senses[0].startsWith("to ") ? "verb" : "other",
    senses,
    forms: [...new Set([simplified, traditional])].map((form) => ({ form, rank: first ? -1 : rank, reading })),
  });
};

// All words of one level, on one line: [{"s":"吧","q":58,…}, …]
const levelList: Parser = (line, w) => {
  if (line.startsWith("[")) for (const { s, q } of JSON.parse(line)) w.grade(s, w.level, q);
};
const HSK = "https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/ca50123cd46c251820c2969a9657879a550df292/wordlists/exclusive/newest";
const ANIMCJK = "https://raw.githubusercontent.com/parsimonhi/animCJK/master";

// "hao3" → "hǎo"
function toneMark(syllable: string): string {
  const m = syllable.replace(/u:/g, "ü").replace(/U:/g, "Ü").match(/^([a-zü]+)([1-5])$/i);
  if (!m) return syllable;
  const [, s, tone] = m;
  if (tone === "5") return s;
  const at = /[ae]/i.test(s) ? s.search(/[ae]/i) : /ou/i.test(s) ? s.search(/o/i) : s.search(/[aeiouü](?!.*[aeiouü])/i);
  if (at < 0) return s;
  const mark = ["\u0304", "\u0301", "\u030C", "\u0300"][Number(tone) - 1];
  return (s.slice(0, at + 1) + mark + s.slice(at + 1)).normalize("NFC");
}

// "erhua variant of 一點|一点[yi1 dian3]" → "a bit; a little (erhua variant of 一点)"
async function explain(senses: string[]): Promise<string[]> {
  return Promise.all(senses.map(async (sense) => {
    const [, kind, word, pinyin] = sense.match(/^((?:\p{L}+ )?variant of) (?:[^\s|[]+\|)?([^\s|[]+)\[([^\]]+)\]/u) ?? [];
    if (!word) return sense;
    const entries = (await findEntries([word], "Chinese")).get(word) ?? [], reading = pinyin.split(" ").map(toneMark).join(" ");
    const [meaning] = JSON.parse((entries.find((e) => e.reading === reading) ?? entries[0])?.senses ?? "[]");
    return meaning && !/variant of/.test(meaning) ? `${meaning} (${kind} ${word})` : sense;
  }));
}

export const chinese: LanguageRules = {
  packs: [{
    id: "cc-cedict",
    language: "Chinese",
    name: "CC-CEDICT",
    downloadMB: 4,
    credit: "CC-CEDICT via MDBG, CC BY-SA 4.0",
    sources: [{ format: "cedict", url: "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz" }],
  }, levels("Chinese", "Word levels HSK 1–9", "HSK word lists: Complete HSK Vocabulary by Yanis Zafirópulos, MIT", [1, 2, 3, 4, 5, 6, 7].map((level) => ({ url: `${HSK}/${level}.min.json`, level })), 3), {
    id: "chinese-strokes",
    language: "Chinese",
    name: "Stroke order",
    downloadMB: 26,
    credit: "AnimCJK by FM&SH and Make Me a Hanzi by Shaunak Kishore, from the fonts of Arphic Technology, Arphic Public License",
    extra: true,
    strokes: true,
    sources: [
      { format: "brush-traditional", url: `${ANIMCJK}/graphicsZhHant.txt` },
      { format: "brush", url: `${ANIMCJK}/graphicsZhHans.txt` },
      { format: "brush", url: "https://raw.githubusercontent.com/skishore/makemeahanzi/master/graphics.txt" }, // more traditional characters
    ],
  }],
  parsers: { cedict, levels: levelList, brush: strokeOrder, "brush-traditional": traditionalStrokes },
  textFiles: ["levels", "brush", "brush-traditional"],
  explain,
  grammar: GRAMMAR,
  segment: segmentChinese,
  glossBreak: "; ",
  commonness,
  characters: { info: characters, words: wordsWith },
};
