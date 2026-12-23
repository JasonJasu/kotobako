// Turns a card's example sentence into a fill-in-the-blank question.
import { segmentChinese } from "./chinese";
import { findBaseForm } from "./lookup";
import { GRAMMAR } from "./grammar";
import { analyzeJapanese, isEnding, type JapaneseToken } from "./reading";
import { toHiragana } from "#lib/romaji.ts";

export interface Cloze { before: string; after: string; en: string; answers: string[] }

export async function makeCloze(card: { word: string; reading: string | null; language: string; examples: string[]; word_class?: string }): Promise<Cloze | null> {
  for (const example of card.examples) {
    const [text, en = ""] = example.split("\n");
    const hit = card.word_class === "grammar" ? findGrammar(text, card.word) : await findWord(text, card);
    if (!hit) continue;
    const [at, surface, reading] = hit;
    const answers = [surface, reading, card.word, card.reading].filter((a): a is string => !!a);
    return { before: text.slice(0, at), after: text.slice(at + surface.length), en, answers: [...new Set(answers)] };
  }
  return null;
}

// Grammar examples mark the part to blank out
function findGrammar(text: string, pattern: string): Hit | null {
  const example = GRAMMAR.find((p) => p.pattern === pattern)?.examples.find((e) => e.text === text);
  return example ? [example.at, example.key] : null;
}

type Hit = [at: number, surface: string, reading?: string];

async function findWord(text: string, { word, reading, language }: { word: string; reading: string | null; language: string }): Promise<Hit | null> {
  if (language === "Japanese") return findJapanese(await analyzeJapanese(text), word, reading);
  if (language === "Chinese") return (await segmentChinese([text]))[0].includes(word) ? [text.indexOf(word), word] : null;
  for (const m of text.matchAll(/\p{L}[\p{L}\p{M}'’-]*/gu)) {
    if (m[0].toLowerCase() === word.toLowerCase() || (await findBaseForm(m[0], language)) === word) return [m.index, m[0]];
  }
  const at = text.toLowerCase().indexOf(word.toLowerCase()); // several words, or a language with endings attached
  return at >= 0 && (/\s/.test(word) || language === "Korean") ? [at, text.slice(at, at + word.length)] : null;
}

function findJapanese(tokens: JapaneseToken[], word: string, reading: string | null): Hit | null {
  let at = 0;
  for (let i = 0; i < tokens.length; at += tokens[i++].surface_form.length) {
    let stem = "";
    for (let n = i; n < tokens.length && stem.length < word.length; n++) {
      const t = tokens[n];
      const base = t.basic_form && t.basic_form !== "*" ? t.basic_form : t.surface_form;
      const inflects = ["動詞", "形容詞"].includes(t.pos);
      if (stem + t.surface_form === word || (reading && reading.length > 1 && toHiragana(stem + t.surface_form) === toHiragana(reading)) || (inflects && [word, reading].includes(stem + base))) {
        let end = n + 1;
        if (inflects) while (end < tokens.length && isEnding(tokens[end])) end++;
        const part = tokens.slice(i, end);
        return [at, part.map((p) => p.surface_form).join(""), toHiragana(part.map((p) => p.reading ?? p.surface_form).join(""))];
      }
      stem += t.surface_form;
    }
  }
  return null;
}
