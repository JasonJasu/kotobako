// English forms: went → go, but building is also a word of its own (see ./forms).
import { getDictDB } from "#lib/server/dict-db.ts";
import { baseWords, explain, findEntries, firstEntry, formOf, inLists, listed, pointsTo } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { cefrLevel, cells } from "../levels";
import type { LanguageRules } from "../server";
import { capital, smallLetters } from "../shared";
import { GRAMMAR } from "./grammar";
import { formMeans, isIrregular } from "./forms";
import { MEANINGS } from "./meanings";
import { ALSO_WORDS, NAMES } from "./names";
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
  if (NAMES.has(e.word) || ALSO_WORDS.has(e.word)) return true;
  const [first = "", ...others]: string[] = (e.senses ?? []).slice(0, 3).map((s: any) => s.glosses?.at(-1) ?? "");
  if (LEARNT_NAME.test(first)) return true;
  if (/\b(?:surname|given name)\b/.test(first)) return false;
  // China is a region in its first meaning, and a country in the second. Some have their translations on a page of their own
  const translations = [e, ...(e.senses ?? [])].reduce((n: number, x: any) => n + (x.translations?.length ?? 0), 0);
  return others.some((g) => LEARNT_NAME.test(g)) || (translations > 60 && PLACE.test(first));
}

// Names are often typed in small letters: ukraine, united states of america
const asName = (text: string) => text.toLowerCase().replace(/(?<![\p{L}'’])\p{L}/gu, (c) => c.toUpperCase()).replace(/ (Of|The|And)(?= )/g, (w) => w.toLowerCase());
const learnt = new Map([...NAMES].map((name) => [name.toLowerCase(), name])); // YouTube, Rio de Janeiro
// How the dictionary may write what someone typed in small letters: Japan, T-shirt, ID card, DVD, DVDs
function spellings(small: string): string[] {
  const all = [learnt.get(small) ?? small, asName(small), capital(small), small.replace(/^[^ ]+/, (w) => w.toUpperCase()), small.toUpperCase(), small.replace(/^[a-z]{2,4}(?=s$)/, (w) => w.toUpperCase())];
  return [...new Set(all)].filter((w) => w !== small);
}

// `exact` when someone looks it up: swimming is the sport then, and in a text it is a form of swim
async function baseForm(typed: string, _guess = true, exact = false): Promise<string | null> {
  if ((NAMES.has(typed) || (exact && ALSO_WORDS.has(typed))) && (await listed(typed, LANG)) === typed) return typed; // Laos isn't the plural of Lao
  const word = await smallLetters(typed, LANG, (w) => NAMES.has(w) || ALSO_WORDS.has(w)), found = await known(word, exact);
  if (word !== word.toLowerCase()) return found ?? known(asName(word));
  for (const name of spellings(word)) {
    if (found && ALSO_WORDS.has(name)) continue;
    const named = NAMES.has(name) ? await listed(name, LANG) : await known(name); // germans: German
    if (named && named !== found && named !== word && (!found || (await nameFirst(named, found)))) return named;
  }
  return found;
}

async function known(word: string, exact = false): Promise<string | null> {
  const form = await listed(word, LANG);
  if (!form) return formOf(word, LANG);
  const [base] = await baseWords(form, LANG);
  return base && formMeans(form, base) === "base" && !(exact && !isIrregular(form) && (await isListedItself(form, base))) ? base : form;
}

// amusing and marketing are words themselves. But trying, a hard adjective, is a form of try, an easy verb, before it is "annoying".
async function isListedItself(form: string, base: string): Promise<boolean> {
  if (MEANINGS.has(form)) return true; // winding, dated
  const { rows } = await (await getDictDB()).execute({ sql: "SELECT word, MIN(level) level FROM levels WHERE language=? AND word IN (?,?) GROUP BY word", args: [LANG, form, base] });
  const level = new Map(rows.map((r) => [String(r.word), Number(r.level)]));
  return level.has(form) && (!level.has(base) || level.get(form)! <= level.get(base)! + 1 || (await findEntries([form], LANG)).get(form)?.[0].word_class === "noun");
}

// june is the month, and not "to rush"; mr is a title, and not a millirem. But may and miss are ordinary words.
async function nameFirst(name: string, word: string): Promise<boolean> {
  if (NAMES.has(name)) return true;
  if (name.toLowerCase() !== word) return false;
  const { listed: known } = await inLists([name, word], LANG);
  if (known.has(name) || known.has(word)) return !known.has(word);
  const entries = await findEntries([name, word], LANG), first = (w: string) => (entries.get(w) ?? []).map((e): string => JSON.parse(e.senses)[0]);
  return first(word).every((s) => isCaseOf(s, name)) && !isCaseOf(first(name)[0], word);
}

// "Alternative letter-case form of Oxford (cloth)", "Uncommon spelling of Christian."
const isCaseOf = (sense: string, word: string) => sense.match(/^(?:\([^)]*\) )?[A-Z][\p{L} -]*\b(?:form|spelling) of ([\p{L}'’.-]*[\p{L}])/u)?.[1] === word;

export const english: LanguageRules = {
  samples: "eat water friend big book sleep dog beautiful school write tree new",
  packs: [wiktionary(LANG, 534), levels(LANG, "Word levels A1–C2", "CEFR-J Wordlist 1.5 © Tono Laboratory, Tokyo University of Foreign Studies, free to use. C1–C2: Octanove Vocabulary Profile, CC BY-SA 4.0",
    [{ url: `${LISTS}/cefrj-vocabulary-profile-1.5.csv` }, { url: `${LISTS}/octanove-vocabulary-profile-c1c2-1.0.csv` }]), { ...sentences(LANG, 7, "en-ja", false), name: "More example sentences" }],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  grammar: GRAMMAR,
  baseForm,
  explain: (senses) => explain(senses, LANG), // "Alternative spelling of judgment: The act of judging."
  async related(word, base) {
    const lower = word.toLowerCase();
    const own = base !== word && base.toLowerCase() !== lower ? await firstEntry(lower, LANG) : undefined;
    const form = base === word ? word : lower;
    return { ...(own && { own_entry: own }), form_of: (await baseWords(form, LANG)).filter((b) => b !== base && formMeans(form, b) !== "own").slice(0, 2) };
  },
  arrange,
  isPhrase: async (text) => (await findEntries(spellings(text.toLowerCase()), LANG)).size > 0, // new zealand, id card
  // march and March, turkey and Turkey
  async alike(typed, word) {
    const tries = [...new Set([word, typed].flatMap((w) => [asName(w), w.toLowerCase(), ...(ALSO_WORDS.has(w.toUpperCase()) ? [w.toUpperCase()] : [])]))].filter((w) => w !== word && w.toLowerCase() === word.toLowerCase());
    const found = await findEntries(tries, LANG);
    return tries.flatMap((w) => found.get(w)?.slice(0, 1) ?? []).filter((e) => !pointsTo(JSON.parse(e.senses)[0]) && !tries.concat(word).some((w) => isCaseOf(JSON.parse(e.senses)[0], w))).map((e) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] }));
  },
  wiktionary: { keepsName: (e) => e.pos === "name" && isLearnt(e) },
};
