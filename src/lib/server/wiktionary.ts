// Reads the Wiktionary files from kaikki.org, which have the same format for every language.
// What only one language needs is in its `wiktionary` rules.
import { rules } from "#lib/languages/server.ts";
import type { Example } from "./dict-db";
import type { Parser } from "./pack-writer";

const CLASSES: Record<string, string> = { noun: "noun", name: "noun", verb: "verb", adj: "adjective", adv: "adverb", phrase: "expression", proverb: "expression", intj: "expression" };

export const wiktionary: Parser = (line, w) => {
  if (!line.startsWith("{")) return;
  const e = JSON.parse(line);
  const own = rules(w.language).wiktionary ?? {};
  const spelling = own.spelling ?? ((s: string) => s);
  const name = !!own.keepsName?.(e);
  if (!e.word || (["name", "character", "symbol", "romanization"].includes(e.pos) && !name)) return;
  const word = spelling(e.word);
  const inflection = (form: string, lemma: string) => { if (!own.notForms?.has(form)) w.inflection(form, lemma); };
  const senses: string[] = [];
  const labels: string[] = [];
  const examples: Example[] = [];
  let dated = true;
  let form = false; // it is a form with a meaning of its own: mich, dem, seine
  for (const s of e.senses ?? []) {
    const gloss = s.glosses?.at(-1);
    const base = s.form_of?.[0]?.word;
    if (base) {
      inflection(word, spelling(base));
      const meaning = base !== word ? own.formMeaning?.(e.pos, gloss ?? "", base) : null;
      if (meaning && !senses.includes(meaning)) {
        senses.push(meaning);
        labels.push("");
        dated = false;
        form = true;
      }
      if (!own.ownMeaning?.test(gloss ?? "")) continue;
    }
    if (!gloss) continue;
    const other = own.onlyAnother?.(gloss);
    if (other) {
      if (other.toLowerCase() !== word.toLowerCase()) inflection(word, spelling(other));
      continue;
    }
    senses.push(gloss);
    const label = wiktionaryLabel(s);
    labels.push(own.hiddenLabel?.test(label) ? "" : label);
    if (!s.tags?.some((t: string) => ["archaic", "obsolete", "dated", "rare"].includes(t))) dated = false;
    for (const x of s.examples ?? []) {
      if (x.text && x.text.length < 160) examples.push({ text: x.text, en: x.english ?? x.translation });
    }
  }
  if (!senses.length) return;
  const plain = own.plainMeaning?.(word, e.pos);
  if (plain) {
    senses.unshift(plain);
    labels.unshift("");
  }
  let romanized: string | undefined;
  for (const f of own.forms?.(e, word) ?? e.forms ?? []) {
    const tags: string[] = f.tags ?? [];
    if (f.form && own.isSplitForm?.(e.pos, f.form, word)) inflection(f.form, word);
    if (tags.includes("romanization")) romanized ??= f.form;
    else if (f.form && !/[\s-]/.test(f.form) && !tags.some((t) => ["table-tags", "inflection-template", "class"].includes(t)))
      inflection(spelling(f.form), word);
  }
  const ipa = e.sounds?.find((s: any) => s.ipa)?.ipa ?? null;
  const reading = romanized ?? (own.reading ? own.reading(e, ipa) : ipa);
  const rank = (dated ? 20 : 0) + (own.rank?.(word, e.pos, senses, { form, name }) ?? 0);
  w.entry({ word, wordClass: CLASSES[e.pos] ?? "other", senses, labels, examples, forms: [{ form: word, reading, rank }] });
};

// Labels that describe grammar rather than when a word is used
const GRAMMAR_LABEL = /^((usually |often |chiefly |sometimes |now )?(in|)?transitive|(usually |often |chiefly |sometimes )?(un)?countable|countable and uncountable|ambitransitive|ditransitive|ergative|copulative|auxiliary|(usually )?not comparable|comparable|attributive|reflexive|etc\.?)$/;

// "(uncountable, Buddhism) Cravings" → "Buddhism". Wiktionary gives each meaning with and without its labels.
function wiktionaryLabel(sense: any): string {
  const labels = (sense.raw_glosses ?? []).flatMap((raw: string, i: number) => {
    const gloss = sense.glosses?.[i];
    const label = gloss && raw.endsWith(gloss) ? raw.slice(0, -gloss.length).trim().match(/^\((.+)\):?$/)?.[1] : null;
    return label ? label.replace(/\)\s*\(/g, ", ").split(/, (?![^(]*\))/) : [];
  });
  const text = [...new Set<string>(labels)].filter((l) => !GRAMMAR_LABEL.test(l)).join(", ");
  return text.length <= 80 ? text : "";
}
