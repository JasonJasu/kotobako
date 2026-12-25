// French: l', d' and qu' in front of words, pronouns after verbs, and accents.
import { commonInExamples, explain, FEMALE } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { cefrLevel } from "../levels";
import type { LanguageRules } from "../server";
import { accentTwins, capital, everydayFirst, everydayRank, firstKnown, formOrWord, gender, isPlace, mostUsed, otherSpelling, relatedForms, saysMeaning, smallLetters, withAccents } from "../shared";
import { GRAMMAR } from "./grammar";
import { NAMES } from "./names";
import { USUAL_MEANING } from "./usual";

const LANG = "French";
const ACCENTS = { a: "àâ", c: "ç", e: "éèêë", i: "îï", o: "ô", u: "ùûü" };

// l'eau, qu'il, donne-moi, est-ce, va-t-il
const BEFORE = /^(?:[ldjmtsnc]|(?:jus|lors|puis|quoi)?qu)'(?=\p{L})/iu;
const AFTER = /-(?:t-)?(?:je|tu|ils?|elles?|on|nous|vous|moi|toi|lui|leur|l[ae]s?|y|en|ce|ci|là)$/i;

// Listed on their own too, but better known as forms: est isn't "east"
const AS_FORM = new Set(`est a as ai ayant une fait dit vu pu dû fini parti donné donne passe laisse allez belle bonne première haute blanche sera soit fut`.split(/\s+/));
// The entry to show, where Wiktionary starts with another
const USUAL: Record<string, string> = {
  son: "det", leur: "det", pas: "adv", pendant: "prep", personne: "noun", devoir: "verb", devenir: "verb", toucher: "verb",
};
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "quelqu'un pron": "someone; somebody; anyone", "mieux adv": "better; best", "voiture noun": "car", "cours noun": "course; class; lesson", "coup noun": "blow; hit; shot; time",
  "beau adj": "beautiful; handsome; fine", "seul adj": "alone; only", "devant prep": "in front of; before", "peine noun": "trouble; sorrow; punishment", "pas adv": "not", "on pron": "one; people; you; we",
  "moins adv": "less; minus", "partir verb": "to leave; to go away", "gens noun": "people", "fête noun": "party; celebration; holiday", "droite noun": "right (side)",
};

// Words from Greek and Latin hardly ever keep le and la in front of their h; haut and its family always do
const MUTE_H = /^(?:hy|ho(?:m[oim]|rlo|rti|rmo|ro|spi|sti|te|nn|nor|raire)|hô|hé(?:mi|mo|si|ca|cto|li|pa|ré)|he(?:pta|xa|rb|ure)|hi(?:sto|ver|bern|ppo)|ha(?:bi|l(?:l?u|o)|rmo|lt[eé]r)|hu(?:m(?:ai|ani|ble|id|il|eu|ou)|il|ît))/;
const ASPIRATED_H = /^(?:haut|hors|huit)/;
// Whether le and la become l', or null when that isn't known: l'homme, le héros
function elides(e: any): boolean | null {
  const word: string = e.word.toLowerCase();
  if (word.length === 1 || /^(onz|oui|uhlan|ulul|y[aeiouéèï](?!use|ux))/.test(word)) return false; // le onze, le yaourt, but l'yeuse
  if (!word.startsWith("h")) return /^[aàâæeéèêëiîïoôœuùûüy]/.test(word);
  const about = JSON.stringify([e.categories, e.senses?.map((s: any) => s.categories)]);
  return about.includes("aspirated h") ? false : about.includes("mute h") ? true : ASPIRATED_H.test(word) ? false : MUTE_H.test(word) || null;
}

// "la maison", "l'eau (f)", "le cheval, les chevaux", "les vacances (f, plural)"
function withArticle(e: any): string | null {
  const g = gender(e);
  if (!g) return null;
  const letters = [g.m && "m", g.f && "f"].filter(Boolean).join("/");
  if (g.plural) return `les ${e.word} (${letters}, plural)`;
  const short = elides(e);
  const own = short === null ? `${e.word} (${letters})` : short ? `l'${e.word} (${letters})` : `${[g.m && "le", g.f && "la"].filter(Boolean).join("/")} ${e.word}`;
  const plural = e.forms?.find((f: any) => f.tags?.length === 1 && f.tags[0] === "plural" && f.form !== "-")?.form;
  return plural && plural !== e.word && plural !== `${e.word}s` ? `${own}, les ${plural}` : own;
}

// livres are books more often than "you deliver", and avions more often planes than "we had" when someone looks it up
const prefer = mostUsed(LANG, (form) => (/ions$/.test(form) ? Infinity : /(?:es|ons)$/.test(form) ? 20 : /s$/.test(form) ? 5 : 2), { voies: "voie", vins: "vin", coupons: "coupon" });

async function baseForm(word: string, guess: boolean, exact = false): Promise<string | null> {
  const name = await NAMES.typed(word.replaceAll("’", "'"), exact);
  if (name) return name;
  const typed = await smallLetters(word.replaceAll("’", "'"), LANG, NAMES.has);
  const found = await formOrWord(typed, LANG, AS_FORM, prefer);
  if (found) return found;
  const inner = typed.replace(BEFORE, "").replace(AFTER, "");
  const rest = inner !== typed ? await baseForm(inner, guess) : null; // c'est-a-dire has nothing to do with est
  if (rest) return rest;
  if (!guess) return null;
  const lower = typed.toLowerCase();
  const spellings = [lower, lower.replaceAll("oe", "œ")].flatMap((w) => [w, ...withAccents(w, ACCENTS)]);
  return firstKnown([...NAMES.loose(lower), capital(lower), ...spellings, ...spellings.map(capital)], LANG, prefer);
}

// word, part of speech, how often it is in the texts of each level, in all of them, level
const levelList: Parser = (line, w) => {
  const c = line.split("\t");
  w.grade(c[0].replaceAll("_", " ").replace(/oe(?=u|il|nol|tus)/g, "œ"), cefrLevel(c[9] ?? ""), -Number(c[8]));
};

export const french: LanguageRules = {
  samples: "manger eau ami grand livre dormir chien beau école écrire arbre nouveau",
  packs: [wiktionary(LANG, 59), levels(LANG, "Word levels A1–C2", "FLELex, CEFRLex project, UCLouvain, CC BY-NC-SA 4.0", [{ url: "https://cental.uclouvain.be/cefrlex/static/resources/fr/FleLex_TT_Beacco.tsv" }]), sentences(LANG, 8, "en-fr")],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  baseForm,
  arrange: everydayFirst(USUAL_MEANING, { assiette: "plate", boisson: "drink; beverage", banal: "ordinary; commonplace", stade: "stadium; stage (of something that develops)", case: "box (on a form); square (on a board)" }),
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
