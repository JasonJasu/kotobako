// Reads the files of the Japanese dictionaries, one line at a time.
import type { Example } from "#lib/server/dict-db.ts";
import type { NewEntry, Parser } from "#lib/server/pack-writer.ts";
import type { Kind } from "../conjugate";
import { toHiragana } from "../romaji";

export const textFiles = ["jlpt", "pitch", "wordnet"];

export const parsers: Record<string, Parser> = {
  // <LexicalEntry> <Lemma writtenForm="発表" …/> <Form writtenForm="はっぴょう" script="hira"/> <Sense synset="…"> <Count>3</Count> … </LexicalEntry>, then
  // <Synset id="…"> <SynsetRelation target="…" relType="antonym"/> … </Synset>
  wordnet(line, w) {
    const attribute = (name: string) => line.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
    if (line.includes("<Lemma ")) w.sense = { word: attribute("writtenForm") ?? "", reading: "", uses: [] };
    else if (line.includes("<Form ") && attribute("script") === "hira") w.sense.reading ||= attribute("writtenForm") ?? "";
    else if (line.includes("<Sense ")) w.sense.uses.push({ synset: attribute("synset") ?? "", count: 0, confidence: Number(attribute("confidenceScore") ?? 1) });
    else if (line.includes("<Count") && w.sense.uses.length) w.sense.uses.at(-1)!.count += Number(line.match(/>(\d+)</)?.[1] ?? 0);
    else if (line.includes("</LexicalEntry>")) w.synonyms();
    else if (line.includes("<Synset ")) w.synset = attribute("id") ?? "";
    else if (attribute("relType") === "antonym") w.contrast(attribute("target") ?? "");
  },

  // <kanji id="kvg:kanji_098df"> … <path d="…"/> … </kanji>
  strokes(line, w) {
    const id = line.match(/<kanji id="(?:kvg:)?kanji_([0-9a-f]+)"/)?.[1];
    if (id) w.drawing = { literal: String.fromCodePoint(parseInt(id, 16)), paths: [] };
    const path = line.match(/<path\b.*?\sd="([^"]+)"/)?.[1];
    if (path) w.drawing.paths.push(path);
    if (line.includes("</kanji>")) w.strokes();
  },

  // "海": ["汁","母","毋","乞"],
  parts(line, w) {
    const m = line.match(/^\s*"(.)": ?(\[[^\]]*\])/u);
    if (m) w.parts(m[1], JSON.parse(m[2]));
  },

  // word, reading, accents: "0" or "1,2" or "(名)0,(副)1"
  pitch(line, w) {
    const [word, reading, accents] = line.trim().split("\t");
    const numbers = [...new Set(accents?.match(/\d+/g)?.map(Number))];
    if (word && numbers.length) w.pitch(word, toHiragana(reading || word), numbers);
  },

  jlpt(line, w) {
    const id = line.match(/^(\d+),/)?.[1];
    if (id && !w.levels.has(id)) w.levels.set(id, w.level);
  },

  jmdict(line, w) {
    if (line.startsWith('"tags":')) w.tags = JSON.parse(line.slice(7, line.lastIndexOf("}") + 1));
    if (!line.startsWith('{"id":')) return;
    const e = JSON.parse(trimRecord(line));
    const meant = e.sense.filter((s: any) => s.gloss.some((g: any) => g.text));
    const senses: string[] = meant.map((s: any) => s.gloss.map((g: any) => g.text).join("; "));
    const labels: string[] = meant.map((s: any) => jmdictLabel(s, w.tags));
    if (!senses.length) return;
    const examples: Example[] = e.sense.flatMap((s: any) => s.examples ?? []).map((x: any) => ({
      text: x.sentences.find((s: any) => s.lang === "jpn")?.text ?? "",
      en: x.sentences.find((s: any) => s.lang === "eng")?.text,
    })).filter((x: Example) => x.text);
    const usuallyKana = e.sense[0].misc?.includes("uk");
    const bonus = Math.min(examples.length, 9) / 10;
    const forms: NewEntry["forms"] = [];
    // Decides between common readings of the same kanji: 得る is える before うる, 風 is かぜ before ふう
    const { partOfSpeech: pos } = e.sense[0];
    const lessLikely = (pos.every((p: string) => /^(suf|pref|ctr|n-suf|n-pref|v[24].*)$/.test(p)) || /^v[24]/.test(pos[0]) ? 1 : 0)
      + (usuallyKana ? 0.5 : 0) - 0.2 * (w.levels.get(e.id) ?? 0);
    e.kanji.forEach((k: any, i: number) => {
      const reading = e.kana.find((r: any) => r.appliesToKanji.some((a: string) => a === "*" || a === k.text)) ?? e.kana[0];
      const unusual = k.tags.some((t: string) => ["sK", "rK", "iK", "oK"].includes(t));
      forms.push({ form: k.text, reading: reading?.text ?? null, rank: (k.common ? 0 : 20) + (unusual ? 10 : 0) + Math.min(i, 5) - bonus
        + (k.common ? lessLikely : 0) - (USUAL_READING[k.text] === reading?.text ? 3 : 0) });
    });
    e.kana.forEach((k: any, i: number) => {
      forms.push({ form: k.text, reading: k.text, rank: (k.common ? 0 : 20) + (e.kanji.length && !usuallyKana ? 6 : 0) + Math.min(i, 5) - bonus });
    });
    const kinds = conjugationKinds(e.sense.flatMap((s: any) => s.partOfSpeech));
    for (const [wordClass, kind] of kinds) {
      for (const f of forms) {
        const readings = f.form === f.reading ? [f.form] : e.kana.filter((r: any) => r.appliesToKanji.some((a: string) => a === "*" || a === f.form)).map((r: any) => r.text);
        for (const reading of readings) w.conjugation(f.form, reading, wordClass, kind, f.rank);
      }
    }
    const main = usuallyKana ? e.kana[0] : (e.kanji[0] ?? e.kana[0]);
    w.entry({
      word: main.text,
      wordClass: jmdictClass(e.sense[0].partOfSpeech),
      common: [...e.kanji, ...e.kana].some((k: any) => k.common),
      senses, labels, examples, forms,
      jlpt: w.levels.get(e.id),
    });
    for (const kind of ["related", "antonym"] as const) {
      // ["下手", "へた・1", 1]: a word, sometimes its reading, sometimes which meaning
      const links = e.sense.flatMap((s: any) => s[kind] ?? []).map((x: any[]) => x.filter((p) => typeof p === "string").map((p) => p.replace(/・\d+$/, "")));
      for (const [word, reading] of new Map<string, string[]>(links.map((l: string[]) => [l.join(), l])).values()) w.link(kind, word, reading ?? null);
    }
    for (const k of e.kanji.filter((k: any) => k.common)) {
      const readings: string[] = e.kana.filter((r: any) => r.common && r.appliesToKanji.some((a: string) => a === "*" || a === k.text)).map((r: any) => r.text);
      const distinct = readings.filter((r, i) => readings.findIndex((x) => toHiragana(x) === toHiragana(r)) === i);
      if (distinct.length > 1) w.readings(k.text, distinct);
    }
  },

  names(line, w) {
    if (!line.startsWith('{"id":')) return;
    const e = JSON.parse(trimRecord(line));
    const meaning = e.translation.flatMap((t: any) => t.translation).filter((t: any) => t.lang === "eng").map((t: any) => t.text).slice(0, 4).join("; ");
    if (!meaning) return;
    const kinds = [...new Set<string>(e.translation.flatMap((t: any) => t.type))];
    w.entries++;
    for (const { text } of e.kanji.length ? e.kanji : e.kana) {
      for (const r of e.kanji.length ? e.kana.filter((r: any) => r.appliesToKanji.some((a: string) => a === "*" || a === text)) : [{ text }]) w.name(text, r.text, kinds, meaning);
    }
  },

  kanjidic(line, w) {
    if (!line.startsWith('{"literal":')) return;
    const k = JSON.parse(trimRecord(line));
    const groups = k.readingMeaning?.groups ?? [];
    const meanings = groups.flatMap((g: any) => g.meanings).filter((m: any) => m.lang === "en").map((m: any) => m.value);
    const readings = groups.flatMap((g: any) => g.readings).filter((r: any) => r.type.startsWith("ja_")).map((r: any) => r.value);
    if (meanings.length) w.kanji(k.literal, k.misc.grade ?? null, meanings.slice(0, 8), [...new Set<string>(readings)].slice(0, 12), k.misc.strokeCounts?.[0] ?? null);
  },
};

// Records are array items: "{…},", or "{…}]" for the last one
const trimRecord = (line: string) => line.slice(0, line.lastIndexOf("}") + 1);

const JMDICT_LABELS: Record<string, string> = {
  hon: "respectful", hum: "humble", pol: "polite", form: "formal", col: "colloquial", fam: "familiar", sl: "slang", "net-sl": "Internet slang", "m-sl": "manga slang",
  vulg: "vulgar", derog: "derogatory", sens: "sensitive", euph: "euphemism", joc: "humorous", chn: "children's language", fem: "female language", male: "male language",
  arch: "archaic", obs: "obsolete", dated: "dated", hist: "historical", rare: "rare", poet: "poetic", abbr: "abbreviation", id: "idiom", proverb: "proverb",
  yoji: "four-character idiom", "on-mim": "sound word",
};

// Politeness and style, then the dialect and the subject: "slang, Kansai dialect", "computing"
function jmdictLabel(sense: any, tags: Record<string, string>): string {
  const subject = (code: string) => (tags[code] ?? "").replace(/,.*/, "").replace(/-ben$/, " dialect");
  return [...(sense.misc ?? []).map((m: string) => JMDICT_LABELS[m]), ...(sense.dialect ?? []).map(subject), ...(sense.field ?? []).map(subject)].filter(Boolean).join(", ");
}

// Everyday readings that the hints in JMdict and the JLPT lists don't bring out
const USUAL_READING: Record<string, string> = {
  一月: "いちがつ", 一行: "いっこう", 主: "おも", 人前: "ひとまえ", 側: "がわ", 品: "しな", 寒気: "さむけ", 市: "し", 抱く: "だく", 捲る: "めくる",
  擦る: "こする", 早々: "そうそう", 札: "さつ", 柄: "がら", 相対: "そうたい", 綿: "わた", 罰: "ばつ", 裏面: "りめん", 金: "かね", 雛: "ひな",
  園: "えん", 未: "み", 毎: "まい",
};

const KINDS: Record<string, Kind> = {
  v1: "ichidan", "v1-s": "ichidan", "v5k-s": "iku", "v5u-s": "tou", v5aru: "honorific", "v5r-i": "aru", vk: "kuru", "vs-i": "suru",
  "adj-i": "i", "adj-ix": "ii", "adj-na": "na",
};

// JMdict's word types → how the word conjugates as a verb, as an adjective and as a noun with する ("" when Kotobako has no table for it)
function conjugationKinds(pos: string[]): [string, Kind | ""][] {
  const kind = (p: string) => KINDS[p] ?? (/^v5[a-z]$/.test(p) ? "godan" : "");
  const pick = (wordClass: string, tags: string[]): [string, Kind | ""][] => (tags.length ? [[wordClass, tags.map(kind).find(Boolean) ?? ""]] : []);
  return [
    ...pick("verb", pos.filter((p) => /^(v\d|vk|vz|vn|vr|vs-|v-)/.test(p))),
    ...pick("adjective", pos.filter((p) => p.startsWith("adj-"))),
    ...(pos.includes("vs") ? [["noun", "suru"] as [string, Kind]] : []),
  ];
}

function jmdictClass(pos: string[]): string {
  for (const p of pos) {
    if (/^(v\d|vk|vz|vn|vr|vs-|vi$|vt$|v-)/.test(p)) return "verb";
    if (/^adj-/.test(p) && p !== "adj-no") return "adjective";
    if (/^adv/.test(p)) return "adverb";
    if (p === "exp" || p === "int") return "expression";
    if (/^(n$|n-|pn$)/.test(p)) return "noun";
  }
  return "other";
}
