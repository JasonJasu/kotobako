// Ukrainian: stress marks and apostrophes, verbs in -ся, and words that start with either у or в.
import { explain, places, type Prefer } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { cefrLevel, cells } from "../levels";
import type { LanguageRules } from "../server";
import { accentTwins, capital, everydayRank, firstKnown, formOrWord, isPlace, oldLast, otherSpelling, relatedForms, saysMeaning, smallLetters, usualFirst, withAccents } from "../shared";
import { wordsSpelled } from "../typed";
import { GRAMMAR } from "./grammar";
import { inCyrillic } from "./latin";
import { plain } from "./index";
import { NAMES } from "./names";
import { AS_FORM, ENTRY, FORM_OF, PLAIN, USUAL_MEANING } from "./usual";

const LANG = "Ukrainian";

// Of the words with this form, the one used most: роботи is of робота, not of робот. Each form of a verb is rarer than one of a noun.
const prefer: Prefer = async (rows, form) => {
  const place = await places(rows.map((r) => r.lemma), LANG), rare = (r: (typeof rows)[number]) => (place.get(r.lemma) ?? 1e6) * (r.verb ? 4 : 1);
  return rows.find((r) => r.lemma === FORM_OF[form]) ?? (place.size ? rows.reduce((a, b) => (rare(b) < rare(a) ? b : a)) : undefined);
};
const known = (word: string) => formOrWord(word, LANG, AS_FORM, prefer);

async function baseForm(word: string, guess: boolean, exact = false): Promise<string | null> {
  const name = await NAMES.typed(plain(word), exact);
  if (name) return name;
  const typed = await smallLetters(plain(word), LANG, NAMES.has), found = await known(typed);
  if (found) return found;
  const lower = typed.toLowerCase();
  // створюється → створює, of створювати
  const active = lower.replace(/с[яь]$/, "");
  if (active !== lower && active.length > 2) {
    const base = (await known(active)) ?? (active.endsWith("ть") ? await known(active.slice(0, -2)) : null);
    if (base) return base;
  }
  // розташовані → розташований, of розташувати
  const ending = lower.match(/^(.{3,}?)(?:ого|ому|ими|им|их|ої|ій|ою|а|у|е|і)$/);
  if (ending) {
    const base = await known(ending[1] + "ий");
    if (base) return base;
  }
  if (!guess) return null;
  const other = /^[ув]/.test(lower) ? (lower[0] === "у" ? "в" : "у") + lower.slice(1) : null; // учитель, вчитель
  return firstKnown([
    ...NAMES.loose(lower), capital(lower), ...(other ? [other] : []),
    lower.replace(/(?<=[бпвмфрк])(?=[яюєї])/, "'"), // сімя
    ...withAccents(lower, { г: "ґ" }),
    ...(/[ое]$/.test(lower) ? [lower.slice(0, -1) + "ий", lower.slice(0, -1) + "ій"] : []), // щорічно → щорічний
  ], LANG);
}

// "alternative form of учи́тель (učýtelʹ): teacher" → "teacher (alternative form of учитель)",
// "synonym of адре́са (adrésa, “address”)" → "address (synonym of адреса)"
const OTHER_WORD = /^([\p{L}\d\/–, -]+? of) (\p{L}[\p{L}\p{M}'’-]*)((?: (?:m|f|n|pl|impf|pf)(?![\p{L}\p{M}]))*)(?: \(([^()“”]*?)(?:, “([^”]+)”)?\))?(?:: (.+))?(.*)$/u;
function gloss(text: string): string {
  const [, kind, word, , , inside, after, rest] = plain(text).match(OTHER_WORD) ?? [];
  if (!word) return text.replace(/^(?:To|An?|Any|Barely|Denotes|Relating|Used|With) /, (w) => w.toLowerCase()).replace(/^([^.]+)\.$/, "$1");
  const meaning = after ?? rest.match(/^ (to .+)/)?.[1] ?? (/noun/.test(kind) && /^to /.test(inside ?? "") ? undefined : inside); // "alternative form of умерти to die"; "verbal noun of … (“to poison”)"
  return meaning ? `${meaning.replace(/[.;]$/, "")} (${kind} ${word})` : `${kind} ${word}${rest}`;
}
// "third-person singular synthetic future indicative imperfective of мати", "1928–1933 spelling of міністр"
const FORM_ONLY = /^[\p{L}\d\/–, -]*\b(?:singular|plural|indicative|imperative|imperfective|perfective|infinitive form|nominative|genitive|dative|accusative|instrumental|locative|vocative|spelling) of (\p{L}[\p{L}'-]*)$/u;
// The headword line knows better than the label: катер is a noun, вказаний an adjective, треба an adverb
const TEMPLATES: Record<string, string> = { "uk-noun": "noun", "uk-verb": "verb", "uk-adj": "adj", "uk-adv": "adv" };
const MISLABELLED: Record<string, string> = { бодай: "particle", "все-таки": "adv" };
function kind({ word, pos, head_templates }: any): string {
  const template = head_templates?.[0]?.name;
  if (MISLABELLED[word]) return MISLABELLED[word];
  if (!["noun", "verb", "adj", "adv"].includes(pos)) return pos;
  if (template !== "head") return TEMPLATES[template] ?? pos;
  return pos === "verb" && /ий$/.test(word) ? "adj" : pos === "adj" && /[оа]$/.test(word) ? "adv" : pos;
}
// Forms that are words of their own once they have a meaning: "British (female equivalent of британець)"
const OWN_WORD = /\((?:[^()]*\b(?:equivalent|noun|participle|degree|diminutive|augmentative|endearing form|singulative)) of [^()]+\)$/;

// Letters that are easily mixed up, also with Russian ones: чоловик → чоловік
const rough = (word: string) => word.toLowerCase().replace(/[іїы]/g, "и").replace(/[єэё]/g, "е").replace(/ґ/g, "г").replace(/['ьъ]/g, "");

// Points for how much the words are used
async function commonness(words: string[]): Promise<number[]> {
  // A phrase is as common as its rarest word: до побачення
  const place = await places(words.flatMap((w) => w.split(" ")), LANG);
  return words.map((w) => {
    const listed = w.split(" ").flatMap((part) => place.get(part) ?? []);
    return listed.length ? 50 - 10 * Math.log10(Math.max(...listed)) : 0;
  });
}

// place, word, part of speech, how often it was counted
const usageList: Parser = (line, w) => {
  const [place, word] = cells(line);
  if (Number(place)) w.used(plain(word), Number(place));
};
// place, word, part of speech, level
const levelList: Parser = (line, w) => {
  const [place, word, kind, level] = cells(line);
  if (Number(place)) w.grade(plain(kind === "PROPN" ? word : word.toLowerCase()), cefrLevel(level ?? ""), Number(place));
};

const LISTS = "https://raw.githubusercontent.com/jake0lawrence/UA-Vocab/45bab69f26d888cee9c0a9fc5791302aa802519e/downloads/ukrainian-frequency";
const dictionary = wiktionary(LANG, 37);

export const ukrainian: LanguageRules = {
  samples: "їсти вода друг великий книжка спати собака гарний школа писати дерево новий",
  packs: [{
    ...dictionary,
    credit: `${dictionary.credit}; the most used words from UA Vocab, CC BY`,
    sources: [...dictionary.sources, { format: "usage", url: `${LISTS}/v0.2.0/lemmas.csv` }],
  }, levels(LANG, "Word levels A1–C1", "Ukrainian Vocabulary Profile (PULS) by O. Synchak, V. Starko, M. Burak and M. Svystun, through UA Vocab, CC BY-NC-SA 4.0", [{ url: `${LISTS}/validated-cefr/lemmas.csv` }]), sentences(LANG, 4, "en-uk")],
  parsers: { usage: usageList, levels: levelList },
  textFiles: ["usage", "levels"],
  baseForm,
  arrange: (form, entries) => usualFirst(USUAL_MEANING, form, entries) ?? oldLast(entries),
  isPhrase: async (text) => !!(await NAMES.typed(plain(text))),
  searchTyped: (typed, guess) => wordsSpelled(inCyrillic(typed), LANG, baseForm, guess),
  related: (word, base) => relatedForms(plain(word), base, LANG, prefer),
  explain: async (senses) => (await explain(senses, LANG)).map(gloss), // the meaning before "alternative form of іти"
  alike: async (typed, word) => [...(await NAMES.twins(word)), ...(await accentTwins(plain(typed), word, LANG, { г: "ґ" }))],
  commonness,
  grammar: GRAMMAR,
  soundsLike: async (word, forms) => new Set(forms.filter((f) => rough(f) === rough(word))),
  wiktionary: {
    spelling: plain,
    kind,
    rareLast: true,
    keepsName: (e) => isPlace(e) || NAMES.keeps(e),
    gloss,
    formMeaning: (pos, text) => (OWN_WORD.test(text) ? text : saysMeaning(pos, text)),
    formsOfForms: true,
    onlyAnother: (text) => otherSpelling(text) ?? text.match(FORM_ONLY)?.[1] ?? null,
    isSplitForm: (_, form, word) => /-/.test(word) && /^[\u0300-\u04FF']+-[\u0300-\u04FF'-]+$/.test(form), // будь-кого
    // The table of each personal pronoun lists all the others
    forms: (e) => (e.pos === "pron" && e.forms?.length > 60 ? e.forms.slice(0, Math.max(0, e.forms.findIndex((f: any) => f.tags?.includes("table-tags")))) : e.forms ?? []),
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: (word, pos, senses, about) => everydayRank({}, PLAIN)(word, pos, senses, about) - (ENTRY[word] && senses[0].startsWith(ENTRY[word]) ? 30 : 0),
  },
};
