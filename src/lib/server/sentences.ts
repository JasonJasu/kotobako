// Example sentences, for the words whose entry has too few.
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { getDictDB, type Example } from "./dict-db";
import { keep } from "./entries";
import { findBaseForm } from "./lookup";
import type { Parser } from "./pack-writer";

const EACH = 8; // sentences kept for each form of a word
const wordsOf = (text: string): string[] => text.match(/\p{L}[\p{L}\p{M}'’-]*/gu) ?? [];

// What a word in a sentence is found by: l'ami is also ami
function keysOf(word: string): string[] {
  const key = word.toLowerCase().replaceAll("’", "'"), rest = key.slice(key.indexOf("'") + 1);
  return rest && rest !== key ? [key, rest] : [key];
}

// Ich habe einen Hund. and its translation, with a tab between them
export const sentencePairs: Parser = (line, w) => {
  const [text = "", en = ""] = line.split("\t").map((s) => s.trim());
  if (text && (en || language(w.language).explainsItself)) w.pairs.set(text, w.pairs.get(text) ?? en);
};

// The easiest sentences first, and only those that a word still needs: short ones made of words that are in many others
export async function* easiest(pairs: Map<string, string>, lang: string): AsyncGenerator<{ text: string; en: string; words: string[] }> {
  const { wordsIn = wordsOf } = rules(lang), all: { text: string; en: string; length: number; words: string[] }[] = [];
  let read = 0;
  for (const [text, en] of pairs) {
    const words = await wordsIn(text);
    if (words.length >= 2 && words.length <= 14) all.push({ text, en, length: words.length, words: [...new Set(words.flatMap(keysOf))] });
    if (++read % 2000 === 0) await new Promise((r) => setImmediate(r)); // let the server answer other requests
  }
  const uses = new Map<string, number>(), common = all.length / 5000;
  for (const { words } of all) for (const word of words) uses.set(word, (uses.get(word) ?? 0) + 1);
  const cost = all.map(({ words, length }) => words.reduce((sum, word) => sum + Math.max(0, Math.log2(common / uses.get(word)!)), Math.abs(length - 6) / 2));
  const kept = new Map<string, number>();
  for (const i of all.keys().toArray().sort((a, b) => cost[a] - cost[b])) {
    const words = all[i].words.filter((word) => (kept.get(word) ?? 0) < EACH);
    for (const word of words) kept.set(word, (kept.get(word) ?? 0) + 1);
    if (words.length) yield { text: all[i].text, en: all[i].en, words };
  }
}

// The forms in the sentences that come from each word: gehen → geht, ging
const formsIn = (lang: string) => keep("sentence forms", lang, async () => {
  const db = await getDictDB(), forms = new Map<string, string[]>(), { notForms } = rules(lang).wiktionary ?? {};
  const words = (await db.execute({ sql: "SELECT DISTINCT word FROM sentence_words WHERE language=?", args: [lang] })).rows.map((r) => String(r.word));
  for (let i = 0; i < words.length; i += 5000) {
    const written = words.slice(i, i + 5000).flatMap((w) => [w, w[0].toUpperCase() + w.slice(1)]);
    const { rows } = await db.execute({ sql: "SELECT DISTINCT i.form, i.lemma FROM json_each(?) j CROSS JOIN inflections i ON i.language=? AND i.form=j.value", args: [JSON.stringify(written), lang] });
    for (const { form, lemma } of rows) if (!notForms?.has(String(form))) forms.set(String(lemma), [...(forms.get(String(lemma)) ?? []), String(form).toLowerCase()]);
    await new Promise((r) => setImmediate(r));
  }
  return forms;
});

export async function sentencesWith(word: string, lang: string): Promise<Example[]> {
  const db = await getDictDB();
  if (!(await db.execute({ sql: "SELECT 1 FROM sentence_words WHERE language=? LIMIT 1", args: [lang] })).rows.length) return [];
  const { attachedEndings, wordsIn } = rules(lang), [own] = keysOf(word);
  const written = new Set([own, ...((!wordsIn && (await formsIn(lang)).get(word)) || [])]);
  if (attachedEndings) {
    const longer = await db.execute({ sql: "SELECT DISTINCT word FROM sentence_words WHERE language=? AND word>? AND word<? LIMIT 50", args: [lang, own, `${own}\uffff`] });
    for (const r of longer.rows) written.add(String(r.word));
  }
  const { rows } = await db.execute({
    sql: `SELECT DISTINCT s.id, s.text, s.en FROM json_each(?) j CROSS JOIN sentence_words w ON w.language=? AND w.word=j.value
          CROSS JOIN sentences s ON s.id=w.sentence ORDER BY s.id LIMIT 40`, args: [JSON.stringify([...written]), lang],
  });
  // A form can belong to another word: Essen is food, and essen is to eat
  const known = new Map<string, boolean>(), found: (Example & { words: string[] })[] = [];
  for (const r of rows) {
    const text = String(r.text), words = await (wordsIn ?? wordsOf)(text);
    for (const w of words.filter((w) => keysOf(w).some((k) => written.has(k)))) {
      if (!known.has(w)) known.set(w, !!wordsIn || w === word || (await findBaseForm(w, lang, false)) === word);
      if (!known.get(w)) continue;
      found.push({ text, en: String(r.en) || undefined, words });
      break;
    }
    if (found.length === 6) break;
  }
  // The easiest one, and then the one least like it
  const [first, ...rest] = found, like = (x: { words: string[] }) => x.words.filter((w) => first.words.includes(w)).length / x.words.length;
  return (first ? [first, ...rest.sort((a, b) => like(a) - like(b))] : []).map(({ text, en }) => ({ text, en }));
}
