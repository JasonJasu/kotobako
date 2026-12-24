// Finds the dictionary words used in a piece of text.
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { findEntries, type Hit } from "./entries";
import { levelOf } from "./levels";
import { difficulty, findBaseForm } from "./lookup";

export interface ArticleWord {
  entry_id: number;
  word: string;
  reading: string | null;
  translation: string;
  difficulty_hint: string;
  count: number;
  sentence: string | null; // where it was found, if short enough for a card
}

const MAX_SENTENCE = 100;

export async function extractWords(text: string, lang: string): Promise<ArticleWord[]> {
  const locale = language(lang).code ?? "en";
  const sentences = [...new Intl.Segmenter(locale, { granularity: "sentence" }).segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  const hits = (await rules(lang).findWords?.(sentences)) ?? (await spacedWords(sentences, lang, locale));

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
      translation: (await rules(lang).explain?.([JSON.parse(entry.senses)[0]]))?.[0] ?? JSON.parse(entry.senses)[0],
      difficulty_hint: await difficulty(word, lang, !!entry.common, await levelOf(word, lang, entry.jlpt)),
      count: 1,
      sentence: usable,
    });
  }
  return [...found.values()];
}

async function spacedWords(sentences: string[], lang: string, locale: string): Promise<Hit[]> {
  const { segment, joinWords } = rules(lang);
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
  const segmented = await segment?.(sentences);
  const tokens: { sentence: string; token: string; base?: string }[] = [];
  for (const [i, sentence] of sentences.entries()) {
    const words = segmented?.[i].map((text) => ({ text, index: 0 }))
      ?? [...segmenter.segment(sentence)].filter((x) => x.isWordLike && /\p{L}/u.test(x.segment)).map((x) => ({ text: x.segment, index: x.index }));
    const joined: { text: string; base?: string }[] = joinWords ? await joinWords(sentence, words) : words;
    for (const { text, base } of joined) tokens.push({ sentence, token: text, base });
  }
  const bases = new Map<string, string | null>();
  for (const { token, base } of tokens) if (!base && !bases.has(token)) bases.set(token, await findBaseForm(token, lang));
  const entries = await findEntries([...bases.values(), ...tokens.map((t) => t.base)].filter((b) => b != null), lang);
  return tokens.flatMap(({ sentence, token, base }) => {
    const word = base ?? bases.get(token);
    return word ? [{ entry: entries.get(word)![0], word, sentence }] : [];
  });
}
