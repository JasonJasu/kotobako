// English forms: went → go, but building is also a word of its own (see ./forms).
import { baseWords, findEntries, firstEntry, formOf, listed, pointsTo } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { cefrLevel, cells } from "../levels";
import type { LanguageRules } from "../server";
import { smallLetters } from "../shared";
import { GRAMMAR } from "./grammar";
import { formMeans } from "./forms";
import { arrange } from "./usual";

const LANG = "English";

const LISTS = "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/d4e45b75b38f27b30dfc5c44d8c571aec7e7092f";
const FORMS = new Set("am are is was were been has had does did".split(" ")); // the list has them beside be, have and do
// enroll/enrol,verb,B2
const levelList: Parser = (line, w) => {
  const [words, , level] = cells(line);
  for (const word of words.split("/")) if (/^\s*\p{L}/u.test(word) && !FORMS.has(word)) w.grade(word.trim(), cefrLevel(level ?? ""));
};

// April, Germany, Paris. Other names, mostly surnames, are left out.
const LEARNT_NAME = /^(?:An? |The )[^.:;]{0,60}\b(?:month of|country|nation|continent|capital)\b/;

// Places, languages and planets that people talk about everywhere have many translations: Ireland, Texas, Arabic
const PLACE = /\b(?:countr(?:y|ies)|continent(?:al)?|state|cit(?:y|ies)|sea|ocean|language|planet|island|region|peninsula)\b/i;
const ORDINARY = new Set(["Hue", "Pagan", "Saga"]); // small places that would hide hue, pagan and saga
function isLearnt(e: any): boolean {
  if (ORDINARY.has(e.word)) return false;
  const [first = "", ...others]: string[] = (e.senses ?? []).slice(0, 3).map((s: any) => s.glosses?.at(-1) ?? "");
  if (LEARNT_NAME.test(first)) return true;
  if (/\b(?:surname|given name)\b/.test(first)) return false;
  // China is a region in its first meaning, and a country in the second. Some have their translations on a page of their own
  return others.some((g) => LEARNT_NAME.test(g)) || ((e.translations?.length ?? 0) > 60 && PLACE.test(first));
}

// Names are often typed in small letters: ukraine, united states of america
const asName = (text: string) => text.toLowerCase().replace(/(?<![\p{L}'’])\p{L}/gu, (c) => c.toUpperCase()).replace(/ (Of|The|And)(?= )/g, (w) => w.toLowerCase());

export const english: LanguageRules = {
  packs: [wiktionary(LANG, 534), levels(LANG, "Word levels A1–C2", "CEFR-J Wordlist 1.5 © Tono Laboratory, Tokyo University of Foreign Studies, free to use. C1–C2: Octanove Vocabulary Profile, CC BY-SA 4.0",
    [{ url: `${LISTS}/cefrj-vocabulary-profile-1.5.csv` }, { url: `${LISTS}/octanove-vocabulary-profile-c1c2-1.0.csv` }]), { ...sentences(LANG, 7, "en-ja", false), name: "More example sentences" }],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  grammar: GRAMMAR,
  async baseForm(typed) {
    const word = await smallLetters(typed, LANG), form = await listed(word, LANG);
    if (!form) return (await formOf(word, LANG)) ?? listed(asName(word), LANG);
    const [base] = await baseWords(form, LANG);
    return base && formMeans(form, base) === "base" ? base : form;
  },
  async related(word, base) {
    const lower = word.toLowerCase();
    const own = base !== word && base !== lower ? await firstEntry(lower, LANG) : undefined;
    const form = base === word ? word : lower;
    return { ...(own && { own_entry: own }), form_of: (await baseWords(form, LANG)).filter((b) => b !== base && formMeans(form, b) !== "own").slice(0, 2) };
  },
  arrange,
  isPhrase: async (text) => (await listed(asName(text), LANG)) !== null, // new zealand
  // march and March, turkey and Turkey
  async alike(typed, word) {
    const tries = [...new Set([word, typed].flatMap((w) => [asName(w), w.toLowerCase()]))].filter((w) => w !== word && w.toLowerCase() === word.toLowerCase());
    const found = await findEntries(tries, LANG);
    return tries.flatMap((w) => found.get(w)?.slice(0, 1) ?? []).filter((e) => !pointsTo(JSON.parse(e.senses)[0])).map((e) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] }));
  },
  wiktionary: { keepsName: (e) => e.pos === "name" && isLearnt(e) },
};
