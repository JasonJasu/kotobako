// Spanish: accents, and small words that are also something else.
import { commonInExamples, explain, FEMALE } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { cells } from "../levels";
import type { LanguageRules } from "../server";
import { accentTwins, capital, everydayFirst, everydayRank, firstKnown, formOrWord, gender, isPlace, mostUsed, otherSpelling, relatedForms, saysMeaning, smallLetters, withAccents } from "../shared";
import { GRAMMAR } from "./grammar";
import { NAMES } from "./names";
import { USUAL_MEANING } from "./usual";

const LANG = "Spanish";
const ACCENTS = { a: "á", e: "é", i: "í", o: "ó", u: "úü", n: "ñ" };

// Listed on their own too, but better known as forms: son isn't "tone"
const AS_FORM = new Set(`son era es ha han he haya había hace puede va van ve vez veces sé sabes pasa deja dejado queda mira trata dado pintado primera nueva buena mala alta baja sus dice sea sido`.split(/\s+/));
// The entry to show, where Wiktionary starts with another
const USUAL: Record<string, string> = { sino: "conj", partido: "noun", incluso: "adv", sentido: "noun" };
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "su det": "his; her; its; their; your (formal)", "mi det": "my", "tu det": "your", "eso pron": "that", "esto pron": "this", "lo pron": "him; it", "les pron": "them; to them",
  "estado noun": "state; condition", "mayor adj": "bigger; older; main", "hay verb": "there is; there are", "primero adj": "first", "juego noun": "game; play",
};

// el agua, el hambre: feminine words that start with a stressed a take "el"
function startsStressed(word: string): boolean {
  if (/^h?á/i.test(word)) return true;
  if (!/^h?a/i.test(word) || /[áéíóú\s]/i.test(word) || word.length === 1 || /^(hache|app)$/.test(word)) return false;
  // Without an accent, the stress is on the last syllable, or the one before it when the word ends in a vowel, n or s
  const syllables = word.toLowerCase().match(/[iu]?[aeo][iuy]?(?![aeo])|[iu]?[aeo]|[iuü]+/g)?.length ?? 0;
  return syllables === (/[aeiouns]$/i.test(word) ? 2 : 1);
}

// "la casa", "el agua (f)", "el/la estudiante", "las gafas (plural)"
function withArticle(e: any): string | null {
  const g = gender(e);
  if (!g) return null;
  if (g.plural) return `${[g.m && "los", g.f && "las"].filter(Boolean).join("/")} ${e.word} (plural)`;
  if (g.f && !g.people && startsStressed(e.word)) return `el ${e.word} (${g.m ? "m/f" : "f"})`;
  return `${[g.m && "el", g.f && "la"].filter(Boolean).join("/")} ${e.word}`;
}

// calles are streets more often than "you (should) be quiet"
const prefer = mostUsed(LANG, (form, verb) => (form === verb.slice(0, -1) + "les" ? 60 : /[aeé]s$/.test(form) ? 15 : 2), { sales: "salir" }); // animales as anima + les is rare

async function baseForm(word: string, guess: boolean, exact = false): Promise<string | null> {
  const name = await NAMES.typed(word, exact);
  if (name) return name;
  const found = await formOrWord(await smallLetters(word, LANG, NAMES.has), LANG, AS_FORM, prefer);
  if (found || !guess) return found;
  const lower = word.toLowerCase(), spellings = [lower, ...withAccents(lower, ACCENTS)];
  return firstKnown([...NAMES.loose(lower), capital(lower), ...spellings, ...spellings.map(capital)], LANG, prefer);
}

// word, kind, how often it is in the texts of five levels and in all of them, and in how many texts of each level.
// It belongs to the level by which it has been in a few texts. Words that are only in one, and names, are left out.
const levelList: Parser = (line, w) => {
  const [word, kind, ...numbers] = cells(line, "\t");
  let texts = 0;
  const at = numbers.slice(6, 11).findIndex((n, i) => (texts += Number(n)) >= (i < 2 ? 3 : 2));
  if (kind !== "NP0") w.grade(word.replaceAll("_", " ").replace(/\b(de|a) el\b/g, (_, p) => (p === "a" ? "al" : "del")), at + 1, -Number(numbers[5]));
};

export const spanish: LanguageRules = {
  samples: "comer agua amigo grande libro dormir perro hermoso escuela escribir árbol nuevo",
  packs: [wiktionary(LANG, 103), levels(LANG, "Word levels A1–C1", "ELELex, CEFRLex project, UCLouvain, CC BY-NC-SA 4.0", [{ url: "https://cental.uclouvain.be/cefrlex/static/resources/es/ELELex.tsv" }], 2), sentences(LANG, 7, "en-es")],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  baseForm,
  arrange: everydayFirst(USUAL_MEANING, { novia: "girlfriend; fiancée; bride", goma: "rubber; eraser", doctora: "doctor (female)", piña: "pineapple; pine cone", pena: "sorrow; pity; punishment" }),
  related: (word, base) => relatedForms(word, base, LANG, prefer),
  explain: (senses) => explain(senses, LANG),
  grammar: GRAMMAR,
  isPhrase: async (text) => !!(await NAMES.typed(text)),
  alike: async (typed, word) => [...(await NAMES.twins(word)), ...(await accentTwins(typed, word, LANG, ACCENTS))],
  commonness: (words) => commonInExamples(words, LANG),
  wiktionary: {
    keepsName: (e) => isPlace(e) || NAMES.keeps(e),
    formMeaning: (pos, gloss) => (pos === "noun" && FEMALE.test(gloss) ? gloss : saysMeaning(pos, gloss)), // profesora
    formsOfForms: true,
    onlyAnother: otherSpelling,
    reading: (e, ipa) => [withArticle(e), ipa].filter(Boolean).join(" · ") || null,
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: everydayRank(USUAL, PLAIN),
  },
};
