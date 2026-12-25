// Indonesian builds words with prefixes and endings: buku → bukunya, kirim → mengirimkan. The dictionary has only some of them.

import { baseWords, commonInExamples, explain, findEntries, formOf, listed, pointsTo } from "#lib/server/entries.ts";
import { sentences, wiktionary } from "#lib/server/packs.ts";
import type { LanguageRules } from "../server";
import { capital, everydayFirst, isPlace } from "../shared";
import { GRAMMAR } from "./grammar";
import { NAMES } from "./names";
import { USUAL_MEANING } from "./usual";

const LANG = "Indonesian";
const VOWEL = /^[aeiou]/;

// me- and pe- change with the first letter of the word, which may disappear: tulis → menulis, sapu → menyapu
function withoutNasal(rest: string): string[] {
  if (rest.startsWith("ny")) return ["s" + rest.slice(2), rest];
  if (rest.startsWith("nge") && rest.length > 5) return [rest.slice(3), rest.slice(2), "k" + rest.slice(2)]; // mengecat → cat
  if (rest.startsWith("ng")) return VOWEL.test(rest.slice(2)) ? [rest.slice(2), "k" + rest.slice(2)] : [rest.slice(2)];
  if (rest.startsWith("m")) return VOWEL.test(rest.slice(1)) ? ["p" + rest.slice(1), rest] : [rest.slice(1)];
  if (rest.startsWith("n")) return VOWEL.test(rest.slice(1)) ? ["t" + rest.slice(1), rest] : [rest.slice(1)];
  return [rest];
}

// What the word may be without one of its parts, the likeliest first
function peel(word: string): string[] {
  const out: string[] = [];
  const doubled = word.match(/^(.{2,})-(.{2,})$/); // buku-buku, berlari-lari, sayur-mayur
  if (doubled) return [doubled[1], ...peel(doubled[2]), doubled[2]];
  if (/^\D{3,}2$/.test(word)) return [word.slice(0, -1)]; // buku2
  for (const ending of ["nya", "lah", "kah", "pun", "ku", "mu", "kan", "i"]) if (word.endsWith(ending)) out.push(word.slice(0, -ending.length));
  if (/^me[mnlrwy]/.test(word)) out.push(...withoutNasal(word.slice(2)));
  if (/^(di|ku|se|ke)/.test(word)) out.push(word.slice(2));
  if (/^(ter|ber|per|kau)/.test(word)) out.push(word.slice(3));
  if (/^(be|te)/.test(word)) out.push(word.slice(2)); // bekerja
  if (/^pe[mnlrwy]/.test(word)) out.push(...withoutNasal(word.slice(2)));
  if (word.endsWith("an")) out.push(word.slice(0, -2));
  if (/^(n[gy]?|m)[aeiou]/.test(word)) out.push(...withoutNasal(word).filter((w) => w !== word)); // casual speech drops me-: ngobrol, nulis
  return out;
}

// Every shorter word it may come from, those with the least taken off first
function possibleRoots(word: string): string[] {
  const found = new Set<string>();
  let level = [word.toLowerCase()];
  for (let step = 0; step < 4 && level.length; step++) {
    level = [...new Set(level.flatMap(peel))].filter((w) => w.length > 2 && !found.has(w) && w !== word);
    for (const w of level) found.add(w);
  }
  return [...found];
}

// Words whose everyday meaning isn't the one listed first
const USUAL_CLASS: Record<string, string> = {
  bisa: "verb", suka: "verb", ini: "det", gua: "pron", kok: "particle", sedang: "adv", dalam: "prep", sampai: "prep", menurut: "prep", atas: "prep", per: "prep",
  benar: "adj", baku: "adj", pas: "adj", lalu: "adv", rapat: "noun",
};
// Plainer than Wiktionary's "abode" and "progressive aspect", and what people type to find them. Added to the everyday entry.
const PLAIN_MEANING: Record<string, string> = { rumah: "house; home", sedang: "in the middle of doing something; currently" };
// Listed as a spelling of another word that it isn't
const NOT_A_FORM = new Set(["sih"]);

async function indonesianRoot(word: string): Promise<string | null> {
  const roots = word.length > 40 ? [] : possibleRoots(word);
  if (!roots.length) return null;
  const known = await findEntries(roots, LANG);
  for (const root of roots) {
    if (known.has(root)) return root;
    const [base] = await baseWords(root, LANG); // dibukakannya: dibukakan is listed as a form
    if (base) return base;
  }
  return null;
}

export const indonesian: LanguageRules = {
  samples: "makan air teman besar buku tidur anjing indah sekolah menulis pohon baru",
  packs: [wiktionary(LANG, 11), sentences(LANG, 1, "en-id")],
  grammar: GRAMMAR,
  arrange: everydayFirst(USUAL_MEANING),
  async baseForm(word, guess, exact) {
    const found = (await NAMES.typed(word, exact)) ?? (await listed(word, LANG)) ?? (await formOf(word, LANG));
    if (found || !guess) return found;
    const names = [...NAMES.loose(word), capital(word.toLowerCase())], known = await findEntries(names, LANG);
    return names.find((n) => known.has(n)) ?? indonesianRoot(word);
  },
  isPhrase: async (text) => !!(await NAMES.typed(text)),
  alike: (_, word) => NAMES.twins(word),
  explain: (senses) => explain(senses, LANG),
  commonness: (words) => commonInExamples(words, LANG, (w) => w.replace(/(?<=.{3})nya$/, "")),
  wiktionary: {
    keepsName: (e) => isPlace(e) || NAMES.keeps(e),
    ownMeaning: /^(female|feminine|equative|superlative)/, // siswi is a female siswa
    notForms: NOT_A_FORM,
    plainMeaning: (word, pos) => ((USUAL_CLASS[word] ?? pos) === pos ? PLAIN_MEANING[word] : undefined),
    rank: (word, pos, senses) => (USUAL_CLASS[word] === pos ? -3 : 0) + (senses.every((s) => pointsTo(s)) ? 5 : 0),
  },
};
