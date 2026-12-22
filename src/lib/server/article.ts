// Finds the dictionary words used in a piece of text.
import { getDictDB } from "./dictionaries";
import { difficulty, findBaseForm } from "./lookup";
import { analyzeJapanese, type JapaneseToken } from "./reading";

export interface ArticleWord {
  entry_id: number;
  word: string;
  reading: string | null;
  translation: string;
  difficulty_hint: string;
  count: number;
  sentence: string | null; // where it was found, if short enough for a card
}

interface Entry { id: number; form: string; word: string; reading: string | null; common: number; senses: string }

const MAX_SENTENCE = 100;
const MAX_COMPOUND = 4; // tokens
const LOCALES: Record<string, string> = { Japanese: "ja", Chinese: "zh", Korean: "ko", French: "fr", Spanish: "es", Russian: "ru", English: "en" };

export async function extractWords(text: string, lang: string): Promise<ArticleWord[]> {
  const locale = LOCALES[lang] ?? "en";
  const sentences = [...new Intl.Segmenter(locale, { granularity: "sentence" }).segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  const hits = lang === "Japanese" ? await japaneseWords(sentences) : await otherWords(sentences, lang, locale);

  const found = new Map<number, ArticleWord>();
  for (const { entry, word, sentence } of hits) {
    const usable = sentence.length <= MAX_SENTENCE ? sentence : null;
    const seen = found.get(entry.id);
    if (seen) {
      seen.count++;
      seen.sentence ??= usable;
      continue;
    }
    found.set(entry.id, {
      entry_id: entry.id,
      word,
      reading: entry.reading,
      translation: JSON.parse(entry.senses)[0],
      difficulty_hint: await difficulty(word, lang, !!entry.common),
      count: 1,
      sentence: usable,
    });
  }
  return [...found.values()];
}

type Hit = { entry: Entry; word: string; sentence: string };

async function findEntries(forms: Iterable<string>, lang: string): Promise<Map<string, Entry[]>> {
  const db = await getDictDB();
  const all = [...new Set(forms)];
  const byForm = new Map<string, Entry[]>();
  for (let i = 0; i < all.length; i += 500) {
    const chunk = all.slice(i, i + 500);
    const rows = (await db.execute({
      sql: `SELECT e.id, e.word, e.common, e.senses, f.form, f.reading FROM forms f JOIN entries e ON e.id=f.entry_id
            WHERE f.language=? AND f.form IN (${chunk.map(() => "?").join(",")}) ORDER BY f.rank, e.id`,
      args: [lang, ...chunk],
    })).rows as unknown as Entry[];
    for (const row of rows) byForm.set(row.form, [...(byForm.get(row.form) ?? []), row]);
  }
  return byForm;
}

// ── Japanese ────────────────────────────────────────────────────────────

const base = (t: JapaneseToken) => (t.basic_form && t.basic_form !== "*" ? t.basic_form : t.surface_form);
const toHiragana = (s: string) => s.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

function isContent(t: JapaneseToken) {
  if (["名詞", "動詞", "形容詞"].includes(t.pos)) return !["非自立", "接尾", "代名詞", "数"].includes(t.pos_detail_1);
  return ["副詞", "接頭詞"].includes(t.pos);
}
// Tokens that may continue a compound: 図書+館, 可能+性, 食べ+始める
function canJoin(t: JapaneseToken) {
  if (t.pos === "名詞") return !["非自立", "代名詞", "数"].includes(t.pos_detail_1);
  return ["動詞", "形容詞"].includes(t.pos) && t.pos_detail_1 === "自立";
}

async function japaneseWords(sentences: string[]): Promise<Hit[]> {
  const parsed = [];
  for (const sentence of sentences) parsed.push({ sentence, tokens: await analyzeJapanese(sentence) });

  const compound = (tokens: JapaneseToken[], at: number, n: number) => {
    const part = tokens.slice(at, at + n);
    return part.slice(0, -1).map((t) => t.surface_form).join("") + base(part[n - 1]);
  };
  const longest = (tokens: JapaneseToken[], at: number) => {
    let n = 1;
    while (n < MAX_COMPOUND && at + n < tokens.length && canJoin(tokens[at + n])) n++;
    return n;
  };

  const forms = new Set<string>();
  for (const { tokens } of parsed) tokens.forEach((t, i) => {
    if (isContent(t)) for (let n = longest(tokens, i); n > 0; n--) forms.add(compound(tokens, i, n));
  });
  const entries = await findEntries(forms, "Japanese");

  const hits: Hit[] = [];
  for (const { sentence, tokens } of parsed) {
    for (let i = 0; i < tokens.length; i++) {
      if (!isContent(tokens[i])) continue;
      for (let n = longest(tokens, i); n > 0; n--) {
        const word = compound(tokens, i, n);
        const options = entries.get(word);
        if (!options) continue;
        const part = tokens.slice(i, i + n);
        // 上手: prefer the entry that is read the way it is read here (only certain for uninflected words)
        const reading = part.every((t) => t.pos === "名詞" && t.reading) ? toHiragana(part.map((t) => t.reading).join("")) : null;
        const entry = options.find((o) => o.reading && toHiragana(o.reading) === reading) ?? options[0];
        const isName = part.every((t) => t.pos_detail_1 === "固有名詞") && !entry.common;
        if (word !== "する" && !/^[\u3040-\u30FF]$/.test(word) && !isName) hits.push({ entry, word, sentence });
        i += n - 1;
        break;
      }
    }
  }
  return hits;
}

// ── Other languages ─────────────────────────────────────────────────────

async function otherWords(sentences: string[], lang: string, locale: string): Promise<Hit[]> {
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
  const tokens = sentences.flatMap((sentence) =>
    [...segmenter.segment(sentence)].filter((s) => s.isWordLike && /\p{L}/u.test(s.segment)).map((s) => ({ sentence, token: s.segment })));
  const bases = new Map<string, string | null>();
  for (const { token } of tokens) if (!bases.has(token)) bases.set(token, await findBaseForm(token, lang));
  const entries = await findEntries([...bases.values()].filter((b) => b !== null), lang);
  return tokens.flatMap(({ sentence, token }) => {
    const word = bases.get(token);
    return word ? [{ entry: entries.get(word)![0], word, sentence }] : [];
  });
}
