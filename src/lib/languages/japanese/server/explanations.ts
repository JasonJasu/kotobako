// What Japanese words mean, explained in Japanese: the Japanese edition of Wiktionary, an optional dictionary.
// It isn't linked to JMdict, so an explanation is only shown when its spelling and reading say it is about the same word.
import { getDictDB } from "#lib/server/dict-db.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { toHiragana } from "../romaji";
import { annotate, type SentenceToken } from "./present";
import { terms } from "./similar";

const HAN = /[\p{Script=Han}ヶ]/u;
const KANA = /^[\u3040-\u30FF]+$/;

// 【恨む・怨む】, （怪しい） or （くび） before a meaning: the spelling or the reading it is for
function marker(text: string): { mark: string; names: string[]; certain: boolean; rest: string } {
  const m = text.match(/^(?:([【（(])((?:[^】）()（]|[（(][^）)]*[）)])*)[】）)]|([\u3040-\u30FF]+)[ 　])\s*/);
  if (!m) return { mark: "", names: [], certain: false, rest: text };
  const names = (m[2] ?? m[3]).replace(/[（(]([^）)]*)[）)]/g, "$1").split(/[、,・\s　:：/／]+/).map((n) => n.replace(/^[-ー～〜＋]|[↗↘]/g, "")).filter(Boolean);
  return { mark: m[0], names, certain: m[1] === "【", rest: text.slice(m[0].length).replace(/^[。、]\s*/, "") };
}

// ── Reading the file ────────────────────────────────────────────────────

const LABELS: Record<string, string> = {
  slang: "俗語", figuratively: "比喩的", abbreviation: "略語", dated: "古風", archaic: "古語", obsolete: "廃語", literary: "文語", historical: "歴史", informal: "口語",
  offensive: "侮蔑的", vulgar: "卑語", childish: "幼児語", humorous: "戯言", euphemistic: "婉曲", dialectal: "方言", Internet: "ネット用語", onomatopoeic: "擬音語",
  transitive: "他動詞", intransitive: "自動詞",
};
const SPEECH = new Set(["尊敬語", "謙譲語", "丁寧語", "美化語", "女性語", "男性語"]);

// "あついの漢字表記。", "「画定」の別表記。", "とかすを参照。": where the meaning is
function pointsTo(gloss: string): string[] {
  const m = gloss.replace(/^[（(][^）)]*[）)]/, "").match(/^「?([^「」。（）()]+?)」?(?:の[^の。]*表記|の別形|に同じ|\s*を?\s*参照|を見よ)[。.]?$/);
  return m ? m[1].split(/[、,・]/).map((w) => w.trim()) : [];
}

// How an example spells the word, or all of it when that isn't marked
const used = (x: { text: string; bold_text_offsets?: [number, number][] }) => (x.bold_text_offsets?.length ? x.bold_text_offsets.map(([a, b]) => x.text.slice(a, b)) : [x.text.slice(0, 200)]);
const bare = (text: string) => text.replace(/。$/, "");
const clean = (gloss: string) => gloss.replace(/\^\((?:\[[^\]]*\]|（[^）]*）)\)/g, "").trim();

export const jawiktionary: Parser = (line, w) => {
  if (!/"lang_code": ?"ja"/.test(line)) return; // the file has every language
  const e = JSON.parse(line);
  if (e.lang_code !== "ja" || !e.word) return;
  const senses: Sense[] = [];
  const see = new Set<string>();
  for (const s of e.senses ?? []) {
    const [text, parent] = (s.glosses ?? []).toReversed().map(clean);
    if (!text || text === marker(text).mark) continue;
    const targets = pointsTo(text);
    targets.forEach((t) => see.add(t));
    if (targets.length || s.form_of) continue;
    const more = text.match(/詳細は「([^」]+)」/)?.[1]; // …（詳細は「じみ」参照）
    if (more) see.add(more);
    if (HAN.test(e.word) && KANA.test(bare(text))) see.add(bare(text)); // 魚 is さかな, which says more
    const label = [...(s.tags ?? []).map((t: string) => LABELS[t]), ...(s.raw_tags ?? []).filter((t: string) => SPEECH.has(t))].filter(Boolean).join("・");
    // （キン）金属元素の一つ → また…: a meaning below another one is for the same spelling and reading
    const full = (marker(text).names.length ? "" : marker(parent ?? "").mark) + text;
    if (senses.some((x) => x.text === full)) continue;
    senses.push({ text: full, ...(label && { label }), examples: (s.examples ?? []).filter((x: any) => x.text).flatMap(used).slice(0, 6) });
  }
  if (!senses.length && !see.size) return;
  const forms = (tags: string[]) => [...new Set<string>((e.forms ?? []).filter((f: any) => f.form && (f.tags ?? []).some((t: string) => tags.includes(t))).map((f: any) => f.form.replace(/^.*【|[\s　（）()-]/g, "")))];
  w.explanation({
    word: e.word, kind: e.pos, senses, see: [...see],
    spellings: forms(["kanji", "canonical", "alternative", "kyūjitai"]).filter((f) => HAN.test(f)), readings: forms(["transliteration"]).map(toHiragana),
    // Translations, and where a loanword is from: 英語 brooch
    english: [...(e.translations ?? []).filter((t: any) => t.lang_code === "en" && t.word).map((t: any) => t.word),
      ...[...(e.etymology_texts ?? []).join(" ").matchAll(/英語\s*([A-Za-z][A-Za-z -]*[A-Za-z])/g)].map((m) => m[1])].slice(0, 12),
  });
};

// ── Finding the explanations of a word ──────────────────────────────────

export interface Explanation { label?: string; tokens: SentenceToken[] }
interface Sense { text: string; label?: string; examples: string[] }
interface Row { word: string; kind: string; senses: Sense[]; see: string[]; spellings: string[]; readings: string[]; english: string[] }

const MOST = 6;
const AFFIX = ["prefix", "suffix", "affix"];
// Which kinds of word may be meant, when only the sound says it is this one
const KINDS: Record<string, string[]> = {
  verb: ["verb", "phrase"], adjective: ["adj", "adj_noun", "adnominal", "noun"], adverb: ["adv", "adj_noun", "noun", "phrase", "conj"],
  noun: ["noun", "adj_noun", "pron", "name", "suffix", "prefix", "affix", "counter", "num", "abbrev", "phrase"],
  expression: ["intj", "phrase", "proverb", "conj", "adv", "adnominal", "contraction"],
  other: ["conj", "particle", "counter", "num", "suffix", "prefix", "affix", "adnominal", "intj", "phrase", "adv", "contraction"],
};

interface Word { word: string; reading: string | null; translation?: string; word_class: string; entry_id?: number }

// The entry a card was made from: read the same way, and with the same meaning if there are several
async function entryOf({ word, reading, translation, word_class }: Word): Promise<number | undefined> {
  if (word_class === "grammar") return;
  const db = await getDictDB();
  const { rows } = await db.execute({
    sql: `SELECT e.id, e.senses, f.reading, (SELECT group_concat(r.reading) FROM readings r WHERE r.word=f.form AND r.entry_id=e.id) more
          FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language='Japanese' AND f.form=? ORDER BY f.rank, e.id`, args: [word],
  });
  const sound = toHiragana(reading ?? word);
  const same = rows.filter((r) => [r.reading ?? word, ...String(r.more ?? "").split(",")].some((x) => toHiragana(String(x)) === sound));
  const exact = same.find((r) => JSON.parse(String(r.senses))[0] === translation);
  if (exact || !same.length) return exact && Number(exact.id);
  // さくら saved as someone's name isn't the tree
  const names = (await db.execute({ sql: "SELECT meaning FROM names WHERE word=?", args: [word] })).rows;
  return names.some((n) => translation === n.meaning || translation?.startsWith(`${n.meaning} (`)) ? undefined : Number(same[0].id);
}

export async function explanations(data: Word): Promise<Explanation[]> {
  const db = await getDictDB();
  if (!(await db.execute("SELECT 1 FROM explanations LIMIT 1")).rows.length) return [];
  const { word } = data, id = data.entry_id ?? (await entryOf(data));
  if (!id) return [];
  const all = async (sql: string, ...args: (string | number)[]) => (await db.execute({ sql, args })).rows as any[];
  const list = (n: number) => Array(n).fill("?").join(",");
  const find = async (words: string[]): Promise<Row[]> => (await all(`SELECT * FROM explanations WHERE word IN (${list(words.length)}) ORDER BY rowid`, ...words))
    .map((r) => ({ word: r.word, kind: r.kind, ...JSON.parse(r.data) }));

  const [entry] = await all("SELECT word, senses FROM entries WHERE id=?", id);
  if (!entry) return [];
  const sound = toHiragana(data.reading ?? word);
  const sounds = new Set([sound, ...(await all("SELECT reading FROM readings WHERE word=? AND entry_id=?", word, id)).map((r) => toHiragana(r.reading))]);
  const own = [...new Set([word, String(entry.word)])].filter((w) => HAN.test(w));
  let rows = await find([...new Set([...own, word, sound, data.reading ?? word])]);
  // ビル isn't びる. タバコ is たばこ, because its page says so.
  const sameWord = rows.filter((r) => r.word === word && word !== sound && KANA.test(word));
  if (sameWord.some((r) => r.senses.length) && !sameWord.some((r) => r.see.includes(sound))) rows = rows.filter((r) => r.word !== sound);
  if (!rows.some((r) => own.includes(r.word) && r.senses.length)) {
    const known = new Set(rows.map((r) => r.word)); // 巨巌 is 巨岩
    const more = [...new Set(rows.filter((r) => own.includes(r.word)).flatMap((r) => r.see))].filter((w) => !known.has(w)).slice(0, 20);
    if (more.length) rows.push(...(await find(more)).filter((r) => HAN.test(r.word) || sounds.has(toHiragana(r.word))));
  }
  if (!rows.length) return [];

  // JMdict knows every spelling of this word, and what else a spelling can be
  const spellings = [...new Set([...own, ...rows.flatMap((r) => [r.word, ...r.spellings, ...r.senses.flatMap((s) => marker(s.text).names)])])].filter((s) => HAN.test(s)).slice(0, 400);
  const forms = spellings.length ? await all(`SELECT form, entry_id, reading, rank FROM forms WHERE language='Japanese' AND form IN (${list(spellings.length)})`, ...spellings) : [];
  const heard = await all("SELECT f.entry_id, e.word, f.rank FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language='Japanese' AND f.form=?", data.reading ?? word);
  const alike = heard.filter((r) => r.entry_id !== id), rank = heard.find((r) => r.entry_id === id)?.rank;
  const mine = new Set([...own, ...forms.filter((f) => f.entry_id === id).map((f) => String(f.form))]);
  const others = new Set(forms.map((f) => String(f.form)).filter((f) => !mine.has(f)));
  // Other words written and read just like this one
  const twins = [...new Set(forms.filter((f) => f.entry_id !== id && mine.has(f.form) && sounds.has(toHiragana(f.reading ?? ""))).map((f) => f.entry_id))];
  const about: About = {
    word, sounds, others, kinds: own.length && ["expression", "other"].includes(data.word_class) ? undefined : KINDS[data.word_class],
    meaning: terms(JSON.parse(entry.senses).join(" ")),
    twins: twins.length ? (await all(`SELECT senses FROM entries WHERE id IN (${list(twins.length)})`, ...twins)).map((e) => terms(JSON.parse(e.senses).join(" "))) : [],
    alike: [...new Set(alike.filter((r) => HAN.test(r.word)).map((r) => stem(r.word)))],
    alone: !alike.length,
    everyday: rank < 10 && !alike.some((r) => r.rank < 10),
    // Whether this is the usual word for the spelling, and for the sound
    usual: !forms.some((f) => f.form === word && f.entry_id !== id && !sounds.has(toHiragana(f.reading ?? "")) && f.rank <= (forms.find((x) => x.form === word && x.entry_id === id)?.rank ?? 0)),
    first: rank != null && !alike.some((r) => HAN.test(r.word) && r.rank < rank),
    sent: rows.some((r) => HAN.test(r.word) && r.see.some((w) => sounds.has(toHiragana(w)))),
  };
  // 暑い and 熱い are spellings of each other in JMdict, so the one that was looked up counts before the rest
  const exact = HAN.test(word) ? choose(rows, about, new Set([word])) : [];
  const senses = exact.length ? exact : choose(rows, about, mine);
  const texts = new Map(senses.map((s) => [s.text, s]));
  return Promise.all([...texts.values()].slice(0, MOST).map(async ({ text, label }) => ({ ...(label && { label }), tokens: await annotate(text, { word, reading: data.reading }) })));
}

interface About { word: string; sounds: Set<string>; others: Set<string>; kinds?: string[]; meaning: Set<string>; twins: Set<string>[]; alike: string[]; alone: boolean; everyday: boolean; usual: boolean; first: boolean; sent: boolean }
const stem = (s: string) => s.match(/^.*[\p{Script=Han}ヶ]/u)![0];

// The meanings that are for this word, when it is spelled in one of these ways
function choose(rows: Row[], { word, sounds, others, kinds, meaning, twins, alike, alone, everyday, usual, first, sent }: About, mine: Set<string>): Sense[] {
  const stems = [...new Set([...mine].map(stem))];
  const rivals = alike.filter((k) => !stems.includes(k));
  const isMine = (s: string) => mine.has(s) || (!/[\u3040-\u309F]/.test(s) && stems.includes(s)); // 【許・容】 is for 許す
  const uses = (senses: Sense[], list: string[]) => senses.filter((s) => s.examples.some((x) => list.some((k) => x.includes(k))));

  const fits = rows.flatMap((row) => {
    const written = HAN.test(row.word);
    const marked: Sense[] = [];
    let senses = row.senses.flatMap((s) => {
      const read = toHiragana(bare(s.text)); // only says how it is read
      if (written && (sounds.has(read) || row.readings.includes(read))) return [];
      const { names, certain, rest } = marker(s.text);
      const kana = names.filter((n) => KANA.test(n)), kanji = names.filter((n) => HAN.test(n));
      const known = (k: string) => sounds.has(toHiragana(k)) || row.readings.includes(toHiragana(k));
      let mark = false, text = s.text;
      if (written && kana.length && (kana.length === names.length || (names[0] === kana[0] && known(kana[0])))) {
        if (!rest || !kana.some((k) => sounds.has(toHiragana(k)))) return [];
        [mark, text] = [true, rest];
      } else if (kanji.some(isMine)) {
        mark = true;
        if (rest && (certain || names.join() === word)) text = rest;
      } else if (!written && kanji.length && (certain || kanji.every((k) => others.has(k) && /[\u3040-\u309F]$/.test(k)))) return [];
      const sense = { ...s, text };
      if (mark) marked.push(sense);
      return [sense];
    });
    if (!senses.length) return [];
    const english = [...terms(row.english.join(" "))];
    const translated = english.some((t) => meaning.has(t));
    if (!translated && twins.some((m) => english.some((t) => m.has(t)))) return [];
    if (written) {
      if (!mine.has(row.word)) return [];
      if (marked.length) return [{ row, senses, sure: true }];
      const read = row.readings.some((r) => sounds.has(r));
      if (row.readings.length ? !read : !translated && (sent || !usual)) return [];
      // A single kanji lists all its readings, so this may be about another one: 生 as in 学生
      const unsure = row.readings.length > 1 && !translated;
      return unsure && (!usual || !kinds?.includes(row.kind)) ? [] : [{ row, senses, sure: !unsure }];
    }
    if (!sounds.has(toHiragana(row.word))) return [];
    // One page for 引く, 弾く and 轢く. Meanings that don't say how they are written are for the usual one.
    const used = uses(senses, stems);
    if (marked.length) return [{ row, senses: first || row.spellings.some(isMine) ? senses : senses.filter((s) => marked.includes(s) || used.includes(s)), sure: true }];
    const rival = uses(senses, rivals).filter((s) => !used.includes(s));
    if (rival.length && mine.size) {
      if (used.length) return [{ row, senses: used, sure: true }];
      if (!row.spellings.some(isMine)) return [];
      senses = senses.filter((s) => !rival.includes(s));
    }
    if (row.spellings.some(isMine)) return senses.length ? [{ row, senses, sure: true }] : [];
    if (row.spellings.length && mine.size) return [];
    if (used.length) return [{ row, senses, sure: true }];
    // Only the sound says it is this word, so nothing may speak against it
    if ((kinds && !kinds.includes(row.kind)) || (english.length && !translated)) return [];
    return [{ row, senses, sure: translated || alone }];
  });
  // The word's own page says most, unless it sends you to the one in kana. There, words that only sound the same may be meant,
  // and without anything to go by the first of them would be the right one only two times in three.
  const written = fits.filter((f) => HAN.test(f.row.word)), kana = fits.filter((f) => !HAN.test(f.row.word)), sure = kana.filter((f) => f.sure);
  const chosen = written.some((f) => f.sure && !AFFIX.includes(f.row.kind)) && !(sent && sure.length) ? written
    : sure.length ? sure : written.length ? written : (kana.length === 1 || everyday) && (sent || !mine.size) ? kana.slice(0, 1) : [];
  return chosen.flatMap((f) => f.senses);
}
