// Turns a card's example sentence into a fill-in-the-blank question.
import { rules } from "#lib/languages/server.ts";
import { findBaseForm } from "./lookup";

export interface Cloze { before: string; after: string; en: string; answers: string[] }

export async function makeCloze(card: { word: string; reading: string | null; language: string; examples: string[]; word_class?: string }): Promise<Cloze | null> {
  for (const example of card.examples) {
    const [text, en = ""] = example.split("\n");
    const hit = card.word_class === "grammar" ? findGrammar(text, card) : await findWord(text, card);
    if (!hit) continue;
    const [at, surface, reading] = hit;
    const answers = [surface, reading, card.word, card.reading].filter((a): a is string => !!a);
    return { before: text.slice(0, at), after: text.slice(at + surface.length), en, answers: [...new Set(answers)] };
  }
  return null;
}

// Grammar examples mark the part to blank out
function findGrammar(text: string, { word, language }: { word: string; language: string }): Hit | null {
  const example = rules(language).grammar?.find((p) => p.pattern === word)?.examples.find((e) => e.text === text);
  return example ? [example.at, example.key] : null;
}

type Hit = [at: number, surface: string, reading?: string];

async function findWord(text: string, { word, reading, language }: { word: string; reading: string | null; language: string }): Promise<Hit | null> {
  const { findInSentence, segment, attachedEndings } = rules(language);
  if (findInSentence) return findInSentence(text, word, reading);
  if (segment) return (await segment([text]))[0].includes(word) ? [text.indexOf(word), word] : null;
  for (const m of text.matchAll(/\p{L}[\p{L}\p{M}'’-]*/gu)) {
    if (m[0].toLowerCase() === word.toLowerCase() || (await findBaseForm(m[0], language)) === word) {
      return [m.index, attachedEndings && m[0].startsWith(word) ? word : m[0]]; // the ending stays in sight
    }
  }
  const at = text.toLowerCase().indexOf(word.toLowerCase()); // several words, or a language with endings attached
  return at >= 0 && (/\s/.test(word) || attachedEndings) ? [at, text.slice(at, at + word.length)] : null;
}
