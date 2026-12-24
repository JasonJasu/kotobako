// Reads the Wiktionary files from kaikki.org, which have the same format for every language.
// What only one language needs is in its `wiktionary` rules.
import { rules } from "#lib/languages/server.ts";
import type { Example } from "./dict-db";
import { FEMALE } from "./entries";
import type { Parser } from "./pack-writer";

const NOT_FORMS = new Set(["table-tags", "inflection-template", "class", "romanization"]);
const CLASSES: Record<string, string> = { noun: "noun", name: "noun", verb: "verb", adj: "adjective", adv: "adverb", phrase: "expression", proverb: "expression", intj: "expression" };

// "agent noun of lehren: one who teaches, teacher" → "one who teaches, teacher". Such words aren't just a form of the other.
const MADE_FROM = /^(?:agent noun|gerund|verbal noun|female equivalent|feminine|(?:endearing )?diminutive|augmentative|singulative) of \S+(?: \((?:[^()]|\([^()]*\))*\))?[;:,] ["“]?(\p{L}.*?)["”]?\.?$/iu;

// Listed among the examples: "Synonyms: …", and how words are made: "ку́рка + -ячий → ку́рячий"
export const NO_SENTENCE = /^(?:[\p{L} -]+(?:nym|term)|Alternative form|Troponym|Usage note)s?:|^\([^)]*\)$|\S \+ .*→/u;

const RARE = ["archaic", "obsolete", "dated", "rare", "dialectal", "historical"];
const parts = (sense: string) => sense.replace(/\((?:[^()]|\([^()]*\))*\)/g, "").split(/[,;]/).map((p) => p.trim().replace(/^(?:to|an?|the) /, "").toLowerCase()).filter(Boolean);

export const wiktionary: Parser = (line, w) => {
  if (!line.startsWith("{")) return;
  const e = JSON.parse(line);
  const own = rules(w.language).wiktionary ?? {};
  if (own.kind) e.pos = own.kind(e);
  const spelling = own.spelling ?? ((s: string) => s);
  const name = !!own.keepsName?.(e);
  if (!e.word || (["name", "character", "symbol", "syllable", "romanization"].includes(e.pos) && !name)) return;
  const word = spelling(e.word);
  const inflection = (form: string, lemma: string) => { if (!own.notForms?.has(form)) w.inflection(form, lemma); };
  const key = `${word} ${e.pos}`;
  const plain = w.plain.has(key) ? undefined : own.plainMeaning?.(word, e.pos); // for its first entry
  if (plain) w.plain.add(key);
  const senses: string[] = [];
  const labels: string[] = [];
  const examples: Example[] = [];
  let dated = true;
  let form = false; // it is a form with a meaning of its own: mich, dem, seine
  // Essen is a meal first, then "eating": what follows from the other word comes last
  const madeFrom = (s: any): string | undefined => (e.pos === "noun" ? s.glosses?.at(-1)?.match(MADE_FROM)?.[1].replace(/["“”]/g, "") : undefined);
  const isRare = (s: any) => !!s.tags?.some((tag: string) => RARE.includes(tag));
  const all: any[] = e.senses ?? [], listed = own.rareLast ? [...all.filter((s) => !isRare(s)), ...all.filter(isRare)] : all, onlyMade = listed.length > 0 && listed.every(madeFrom);
  for (const s of [...listed.filter((s) => !madeFrom(s)), ...listed.filter(madeFrom)]) {
    const made = madeFrom(s), written = s.glosses?.at(-1), gloss = made ?? (written && own.gloss ? own.gloss(written) : written);
    const base = made ? null : s.form_of?.[0]?.word;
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
    if (!gloss || /^\[[^\]]*\]$/.test(gloss) || (name && /\b(?:surname|given name)\b/.test(gloss))) continue;
    const other = plain ? null : own.onlyAnother?.(gloss);
    if (other) {
      if (other.toLowerCase() !== word.toLowerCase()) inflection(word, spelling(other));
      continue;
    }
    senses.push(gloss);
    const label = wiktionaryLabel(s);
    labels.push(own.hiddenLabel?.test(label) ? "" : label);
    if (!s.tags?.some((t: string) => ["archaic", "obsolete", "dated", "rare"].includes(t))) dated = false;
    for (const x of s.examples ?? []) {
      if (x.text && x.text.length < 160 && !NO_SENTENCE.test(x.text)) examples.push({ text: x.text, en: x.english ?? x.translation });
    }
  }
  if (!senses.length && !plain) {
    const base = own.formsOfForms && e.senses?.find((s: any) => s.form_of)?.form_of[0].word;
    if (base) for (const f of own.forms?.(e, word) ?? e.forms ?? []) if (f.form && f.tags?.length && !/[\s-]/.test(f.form) && !f.tags.some((t: string) => NOT_FORMS.has(t))) inflection(spelling(f.form), spelling(base));
    return;
  }
  if (plain) {
    // What it already says isn't repeated: "work, job" and "work (labor, employment)". More than half of the words must be the same, or all in a meaning with a label.
    const said = new Set(parts(plain));
    for (let i = senses.length - 1; i >= 0; i--) {
      const own = parts(senses[i]), same = own.filter((p) => said.has(p)).length;
      if (!same || (labels[i] ? same < own.length : same * 2 <= own.length)) continue;
      senses.splice(i, 1);
      labels.splice(i, 1);
    }
    senses.unshift(plain);
    labels.unshift("");
  }
  let romanized: string | undefined;
  for (const f of own.forms?.(e, word) ?? e.forms ?? []) {
    const tags: string[] = f.tags ?? [];
    if (f.form && own.isSplitForm?.(e.pos, f.form, word)) inflection(spelling(f.form), word);
    if (tags.includes("romanization")) romanized ??= f.form;
    else if (f.form && !/[\s-]/.test(f.form) && !tags.some((t) => NOT_FORMS.has(t)))
      inflection(spelling(f.form), word);
  }
  const ipa = e.sounds?.find((s: any) => s.ipa)?.ipa ?? null;
  const reading = romanized ?? (own.reading ? own.reading(e, ipa) : ipa);
  const rank = (dated && !plain ? 20 : 0) + (onlyMade || senses.every((s) => FEMALE.test(s)) ? 0.5 : 0) + (own.rank?.(word, e.pos, senses, { form, name }) ?? 0);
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
