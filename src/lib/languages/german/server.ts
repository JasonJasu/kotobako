// What is special about German: articles, capital letters, umlauts and words joined into one.
import { getDictDB } from "#lib/server/dict-db.ts";
import { baseWords, commonInExamples, contentSize, explain, FEMALE, findEntries, firstEntry, inLists, isForm, isOwnWord, pointsTo, type BaseRow, type Entry, type FoundWord, type WordPart } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import { cells } from "../levels";
import type { LanguageRules } from "../server";
import { everydayFirst } from "../shared";
import { GRAMMAR } from "./grammar";
import { NAMES } from "./names";
import { USUAL_MEANING } from "./usual";

const LANG = "German";

const ARTICLES: Record<string, string> = { m: "der", f: "die", n: "das" };
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// "das Haus, die Häuser" from a Wiktionary entry, or null when it isn't a noun with a known gender
function withArticle(e: any): string | null {
  if (e.pos !== "noun") return null;
  const genders = String(e.head_templates?.[0]?.expansion ?? "").slice(e.word.length).match(/^ (pl|[mfn](?: or [mfn])*)\b/)?.[1];
  if (!genders) return null;
  if (genders === "pl") return `die ${e.word} (plural)`;
  const plural = e.forms?.find((f: any) => f.tags?.length === 1 && f.tags[0] === "plural" && f.form !== "-")?.form;
  return `${genders.split(" or ").map((g) => ARTICLES[g]).join("/")} ${e.word}${plural ? `, die ${plural}` : ""}`;
}

// Everyday words that aren't the ones listed first
const USUAL_SENSE: Record<string, RegExp> = { Bank: /financial/ };
const USUAL_POS: Record<string, string> = {
  wollen: "verb", passiert: "verb", endlich: "adv", wirklich: "adv", gar: "adv", eben: "adv", mehr: "adv", früher: "adv",
};
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "der article": "the", "sein verb": "to be", "haben verb": "to have", "werden verb": "to become; will (future)", "müssen verb": "to have to; must",
  "bleiben verb": "to stay; to remain", "fahren verb": "to go (by vehicle); to drive; to ride", "legen verb": "to lay; to put", "setzen verb": "to set; to put", "verstehen verb": "to understand",
  "gerade adv": "right now; just now; exactly", "natürlich adv": "of course; naturally", "halt adv": "just; simply", "mal adv": "once; sometime; just (softens a request)", "immer adv": "always",
  "wohl adv": "probably; well", "zwar adv": "admittedly; it is true that", "eher adv": "rather; sooner", "darum adv": "therefore; that's why", "ja intj": "yes",
  "um prep": "around; at (a time)", "ab prep": "from; as of", "ob conj": "whether; if", "sondern conj": "but rather",
  "Arbeit noun": "work; job", "Bild noun": "picture; image", "Film noun": "film; movie", "Gesetz noun": "law", "Grund noun": "reason; ground", "Leben noun": "life", "Platz noun": "place; seat; square",
  "Punkt noun": "point; dot", "Tisch noun": "table", "Uhr noun": "clock; watch; o'clock",
};
const plainMeaning = (word: string, pos: string): string | undefined => PLAIN[`${word} ${pos}`];
const germanRank = (word: string, pos: string, senses: string[]) =>
  plainMeaning(word, pos) ? -5 : USUAL_POS[word] === pos || senses.some((s) => USUAL_SENSE[word]?.test(s)) ? -2 : 0;

const POSSESSIVES: Record<string, string> = { mein: "my", dein: "your", sein: "his, its", ihr: "her, their", Ihr: "your (polite)", unser: "our", euer: "your (plural)", kein: "no, not a" };
// What a form says itself: "accusative of ich: me", "form of sein: his, its". Other forms only lead to the word they come from.
function formMeaning(pos: string, gloss: string, base: string): string | null {
  if ((pos === "det" || base === "kein") && POSSESSIVES[base]) return `form of ${base}: ${POSSESSIVES[base]}`;
  if (["pron", "article"].includes(pos) && / of \p{L}+(?:[:;]| \() ?/u.test(gloss)) return gloss;
  return /^(female|feminine) equivalent/.test(gloss) ? gloss : null;
}

// Countries, cities and rivers: "Germany (a country in Central Europe)". Surnames and first names have no meaning to learn.
const isPlace = (e: any): boolean =>
  e.pos === "name" && (e.senses ?? []).some((s: any) => /^\p{Lu}[\p{L} -]+ \((?:an? |the |[^)]*(?:country|city|river|state|capital|continent))/u.test(s.glosses?.at(-1) ?? "") && !/surname|given name/.test(s.glosses.at(-1)));

// The table of each personal pronoun lists all the others
const PERSONAL = new Set(["ich", "du", "er", "sie", "es", "wir", "ihr", "Sie"]);

// "Formerly standard spelling of muss which was…", "Switzerland … standard spelling of groß" → muss, groß.
// "Dative singular … forms of alles" is only a form too.
function onlyAnother(gloss: string): string | null {
  return gloss.match(/^(?:former(?:ly)?|obsolete|superseded|nonstandard|archaic|dated|switzerland)\b[^:]*? spelling of (\p{L}+)/iu)?.[1]
    ?? gloss.match(/^(?:genitive|dative|accusative|nominative)\b[^:;]* of (\p{L}+) \(["“]/iu)?.[1] ?? null;
}

const UMLAUT: Record<string, string> = { a: "ä", o: "ö", u: "ü", A: "Ä", O: "Ö", U: "Ü" };
// The same word with one letter spelled in full: schon → schön
const nearSpellings = (word: string) => [
  ...[...word].flatMap((c, i) => (UMLAUT[c] ? [word.slice(0, i) + UMLAUT[c] + word.slice(i + 1)] : [])),
  ...[...word.matchAll(/ss/g)].map((m) => `${word.slice(0, m.index)}ß${word.slice(m.index + 2)}`),
];
// How a word typed without ä, ö, ü and ß may be meant: schoen, gross, Maedchen, uber
function fullSpellings(word: string): string[] {
  let all = [word];
  for (const [typed, letter] of [["ae", "ä"], ["oe", "ö"], ["ue", "ü"], ["Ae", "Ä"], ["Oe", "Ö"], ["Ue", "Ü"], ["ss", "ß"]]) {
    all = all.flatMap((w) => (w.includes(typed) ? [w.replaceAll(typed, letter), w.replace(typed, letter), w] : [w]));
  }
  const digraphs = all.filter((w) => w !== word).slice(0, 32);
  return [...new Set([...digraphs, ...[word, ...digraphs].flatMap(nearSpellings)])].slice(0, 200);
}

const LINKS = ["", "s", "es", "n", "en", "er", "e"];

// The words joined into one: Krankenhausbett → Krankenhaus, Bett
async function compoundParts(word: string): Promise<WordPart[]> {
  const w = word.toLowerCase(), n = w.length;
  if (n < 6 || n > 60 || !/^[a-zäöüß]+$/.test(w)) return [];
  const pieces = new Set<string>();
  for (let i = 0; i < n; i++) for (let j = i + 3; j <= Math.min(n, i + 25); j++) if (j - i < n) pieces.add(w.slice(i, j));
  // Nouns first, then other words, then verbs without their ending: Fahr|karte
  const forms = [...pieces].flatMap((p) => [capital(p), p, `${p}en`]);
  const entries = await findEntries(forms, "German");
  const ends = [...pieces].filter((p) => w.endsWith(p)).map(capital);
  const inflected = new Map<string, string>(); // Betten → Bett
  if (ends.length) {
    const { rows } = await (await getDictDB()).execute({ sql: `SELECT form, lemma FROM inflections WHERE language='German' AND form IN (${ends.map(() => "?").join(",")})`, args: ends });
    const lemmas = await findEntries(rows.map((r) => String(r.lemma)), "German");
    for (const r of rows) if (lemmas.has(String(r.lemma)) && !inflected.has(String(r.form))) {
      inflected.set(String(r.form), String(r.lemma));
      entries.set(String(r.lemma), lemmas.get(String(r.lemma))!);
    }
  }
  const usable = (form: string) => entries.has(form) && !/(affix|prefix|suffix|abbreviation|initialism)/i.test(entries.get(form)![0].senses.slice(0, 80));
  const wordFor = (from: number, to: number): [string, number] | null => {
    const p = w.slice(from, to), short = p.length === 3 ? 0.7 : 0;
    if (usable(capital(p))) return [capital(p), 1 + short];
    if (to === n && inflected.has(capital(p))) return [inflected.get(capital(p))!, 1.1 + short];
    if (usable(p)) return [p, 1.3 + short];
    return to < n && usable(`${p}en`) ? [`${p}en`, 1.5 + short] : null;
  };
  const best: ({ cost: number; from: number; word: string } | null)[] = [{ cost: 0, from: 0, word: "" }];
  for (let to = 3; to <= n; to++) {
    best[to] = null;
    for (const link of to < n ? LINKS : [""]) {
      const end = to - link.length;
      if (!w.slice(0, to).endsWith(link)) continue;
      for (let from = Math.max(0, end - 25); from <= end - 3; from++) {
        if (!best[from] || (from === 0 && to === n)) continue;
        const found = wordFor(from, end);
        const cost = found ? best[from]!.cost + found[1] + (link ? 0.1 : 0) : Infinity;
        if (cost < (best[to]?.cost ?? Infinity)) best[to] = { cost, from, word: found![0] };
      }
    }
  }
  const parts: WordPart[] = [];
  for (let to = n; to > 0 && best[to]; to = best[to]!.from) {
    const entry: Entry = entries.get(best[to]!.word)![0];
    parts.unshift({ word: best[to]!.word, entry_id: entry.id, reading: entry.reading, translation: JSON.parse(entry.senses)[0], common: false });
  }
  return parts.filter((p, i) => parts.findIndex((x) => x.word === p.word) === i);
}

// Parts that leave the verb for the end of the clause: ich stehe um sieben auf.
// Adjectives such as gut are left out, since "er macht es gut" is rarely gutmachen.
const PARTICLES = new Set(`ab an auf aus bei dar durch ein empor entgegen fern fest fort heim her herab heran herauf heraus herbei herein herum herunter hervor hin hinauf hinaus
  hinein hinunter hinweg hinzu hoch kennen los mit nach nieder raus rein rum runter statt teil um unter vor voran voraus vorbei weg weiter wieder zu zurück zusammen`.split(/\s+/));
const NEXT_CLAUSE = new Set(["und", "oder", "aber", "sondern", "denn", "doch", "als", "wie", "bis", "zu"]); // er fängt an zu weinen
const STARTING_POINT = /^(hier|dort|da|jetzt|nun|heute|morgen|anfang|beginn|klein|grund|haus|kind|kindheit|natur|vornherein|weitem|außen|innen|oben|unten|vorn|hinten|\p{L}+tag)$/iu;

// The words of a sentence, with split verbs put together: "stehe … auf" is one word whose `base` is aufstehen
async function joinVerbs(sentence: string, words: { text: string; index: number }[]): Promise<{ text: string; base?: string }[]> {
  const gap = (i: number) => sentence.slice(i < 0 ? 0 : words[i].index + words[i].text.length, words[i + 1]?.index ?? sentence.length); // after word i
  const endsClause = (i: number) => {
    const next = words[i + 1]?.text;
    if (!PARTICLES.has(words[i].text)) return false;
    if (next && !/[^\s"“”„»«'’]/.test(gap(i)) && !NEXT_CLAUSE.has(next)) return false;
    // auf und ab, ab und zu; von hier aus, von Anfang an
    const pair = (a?: string, and?: string, b?: string) => /^(und|oder)$/.test(and ?? "") && PARTICLES.has(a ?? "") && PARTICLES.has(b ?? "");
    if (pair(words[i].text, next, words[i + 2]?.text) || pair(words[i - 2]?.text, words[i - 1]?.text, words[i].text)) return false;
    return !(["an", "ab", "auf", "aus"].includes(words[i].text) && /^vo[nm]$/i.test(words[i - 2]?.text ?? "") && STARTING_POINT.test(words[i - 1].text));
  };
  const ends = words.flatMap((_, i) => (endsClause(i) ? [i] : []));
  if (!ends.length) return words.map(({ text }) => ({ text }));

  // Only nouns have a capital, except at the start
  const canBeVerb = (i: number) => /^\p{Ll}/u.test(words[i].text) || i === 0 || /[„“"»«:–-]/.test(gap(i - 1));
  const form = (verb: number, end: number) => `${words[verb].text.toLowerCase()} ${words[end].text}`;
  const before = (end: number) => {
    const found: number[] = [];
    for (let i = end - 1; i >= 0 && end - i <= 30 && !/[;:.!?]/.test(gap(i)); i--) if (canBeVerb(i)) found.push(i);
    return found;
  };
  const forms = [...new Set(ends.flatMap((end) => before(end).map((i) => form(i, end))))];
  const lemmas = new Map<string, string>();
  if (forms.length) {
    const { rows } = await (await getDictDB()).execute({
      sql: "SELECT DISTINCT i.form, i.lemma FROM inflections i WHERE i.language='German' AND i.form IN (SELECT value FROM json_each(?))", args: [JSON.stringify(forms)],
    });
    const known = await findEntries(rows.map((r) => String(r.lemma)), "German");
    for (const r of rows) {
      const lemma = String(r.lemma);
      // "die Tür ist zu" isn't worth a verb of its own
      if (known.has(lemma) && lemma.startsWith(String(r.form).split(" ")[1]) && !lemma.endsWith("sein") && !lemmas.has(String(r.form))) lemmas.set(String(r.form), lemma);
    }
  }
  // bitte and gleich are forms of bitten and gleichen too, but hardly ever meant as such
  const own = await findEntries(new Set([...lemmas.keys()].map((f) => f.split(" ")[0])), "German");
  const isOther = (i: number) => { const entry = own.get(words[i].text.toLowerCase())?.[0]; return !!entry && entry.word_class !== "verb"; };
  const verbs = new Map<number, string>(), used = new Set<number>();
  for (const end of ends) {
    const fitting = before(end).filter((i) => !verbs.has(i) && lemmas.has(form(i, end))); // nearest first
    const verb = fitting.find((i) => !isOther(i)) ?? fitting[0];
    if (verb === undefined) continue;
    verbs.set(verb, lemmas.get(form(verb, end))!);
    used.add(end);
  }
  return words.flatMap(({ text }, i) => (used.has(i) ? [] : [{ text, base: verbs.get(i) }]));
}

// führt is from führen before fahren, though fahren has the longer entry
function closest(rows: BaseRow[], form: string): BaseRow | undefined {
  const shared = (r: BaseRow) => {
    const lemma = String(r.lemma).replaceAll("ß", "ss"), typed = form.replaceAll("ß", "ss");
    let n = 0;
    while (n < lemma.length && lemma[n] === typed[n]) n++;
    return n;
  };
  return rows.find((r) => String(r.lemma).replaceAll("ß", "ss") === form) ?? rows.find((r) => Number(r.size) >= 3 && shared(r) >= shared(rows[0]) + 2);
}
const bases = (form: string) => baseWords(form, LANG, closest);

// Words that look like a form of another one: a Zeuge is a witness, and has nothing to do with Zeug
const OWN = new Set("Zeuge Marke Herde Akte Plätzchen Billet Französin Mitarbeiterin Sekretärin".split(" "));
const AS_FORM = new Set(["weiß"]); // "I know" more often than "white"

// Whether a German form is likelier to be meant as part of `base` than as its own entry
async function outweighs(base: string, form: string): Promise<boolean> {
  if ((base === base.toLowerCase()) !== (form === form.toLowerCase()) || OWN.has(form)) return false;
  if (!AS_FORM.has(form) && (await isOwnWord(form, base, LANG))) return false;
  const { rows } = await (await getDictDB()).execute({
    sql: "SELECT e.word_class, e.senses, f.rank FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language='German' AND f.form=? ORDER BY f.rank, e.id LIMIT 1", args: [form],
  });
  if (FEMALE.test(JSON.parse(String(rows[0].senses))[0])) return false; // Freundin isn't Freund
  if (rows[0].rank as number < 0 || !["noun", "verb", "adjective"].includes(String(rows[0].word_class))) return false;
  return (await contentSize(base, LANG)) >= 4 * (await contentSize(form, LANG));
}

// auf jeden Fall, typed in small letters or at the start of a sentence
function phrases(text: string): string[] {
  return [text.toLowerCase().replace(/(?<= )\p{L}(?=[^ ]*$)/u, (c) => c.toUpperCase()), text.charAt(0).toLowerCase() + text.slice(1)];
}

// Whether a noun is meant though its capital is missing: wein, arbeit and zimmer are, while macht is of machen, and junge of jung
async function meansNoun(noun: string, lower: string, base: string): Promise<boolean> {
  const { listed } = await inLists([noun, lower, base], LANG);
  if (!listed.has(noun) || listed.has(lower)) return false;
  if (listed.has(base) && !/^(?:ab|an|auf|aus|ein|vor|zu)/.test(base) && base.replace(/e?n$/, "") + "t" === lower) return false; // abfahrt is no form that stands in one word
  return !(listed.has(base) && base + "e" === lower);
}

async function baseForm(word: string, guess: boolean): Promise<string | null> {
  const name = await NAMES.typed(word);
  if (name) return name;
  if (word === "Schade") return "schade"; // "a pity!", and not the damage, which is Schaden
  const lower = word.toLowerCase(), noun = capital(lower);
  for (const form of new Set([word, lower])) {
    // Tage is far more often days than the rare word with this spelling, and Jungen are boys, not jungen
    const [base] = await bases(form), own = await isForm(form, LANG);
    if (base && (own ? await outweighs(base, form) : form !== lower)) {
      const { listed } = await inLists([form, lower], LANG);
      if (form === lower || !listed.has(lower) || listed.has(form)) return base;
      continue; // Weil at the start of a sentence is weil, and not of Weile
    }
    if (own) return form;
  }
  // Nouns have a capital, which is often left out. "macht" is still a form of machen first, and "haus" is hardly one of hausen.
  const [verb] = word === lower ? await bases(lower) : [];
  if (word === lower && verb && (await isForm(noun, LANG)) && (await meansNoun(noun, lower, verb))) return noun;
  if (verb && /^e[nrsm]?$/.test(lower.replace(verb, "")) && (await findEntries([verb], LANG)).get(verb)?.[0].word_class === "adjective") return verb; // weiße isn't die Weiße
  if (word !== noun && (await isForm(noun, LANG)) && (!verb || (await contentSize(noun, LANG)) > (await contentSize(verb, LANG)))) return noun;
  for (const form of new Set([word, lower, noun])) {
    const [base] = await bases(form);
    if (base) return base;
  }
  for (const form of [...phrases(word), ...(lower.length < 5 ? [lower.toUpperCase()] : []), ...NAMES.loose(lower)]) if (await isForm(form, LANG)) return form;
  if (!guess) return null;
  const spellings = fullSpellings(word).flatMap((s) => [...new Set([s, capital(s)])]);
  const known = await findEntries(spellings, LANG);
  for (const s of spellings) if (known.has(s)) return s;
  for (const s of spellings) {
    const [base] = await bases(s); // Haeuser
    if (base) return base;
  }
  return null;
}

// German words that differ from what was typed only in a capital or an umlaut: schon and schön, essen and das Essen
async function lookAlikes(typed: string, word: string): Promise<FoundWord[]> {
  const swap = (w: string) => (w === w.toLowerCase() ? capital(w) : w.toLowerCase());
  const tries = [...new Set([typed, word].flatMap((w) => [w, swap(w), ...nearSpellings(w), ...nearSpellings(swap(w))]))].filter((w) => w !== word && w !== typed);
  const entries = await findEntries(tries, LANG);
  return tries.flatMap((w) => (entries.has(w) ? [entries.get(w)![0]] : [])).filter((e) => !pointsTo(JSON.parse(e.senses)[0])).slice(0, 4)
    .map((e) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] }));
}

// "Abend","https://www.dwds.de/wb/Abend","Substantiv",…
const levelList: Parser = (line, w) => {
  const [word, link] = cells(line);
  if (link?.startsWith("http")) w.grade(word, w.level);
};

export const german: LanguageRules = {
  samples: "essen Wasser Freund groß Buch schlafen Hund schön Schule schreiben Baum neu",
  packs: [wiktionary(LANG, 99), { ...levels(LANG, "Word levels A1–B1", "Goethe-Zertifikat word lists © Goethe-Institut, offered by DWDS (dwds.de)", ["A1", "A2", "B1"].map((l, i) => ({ url: `https://www.dwds.de/api/lemma/goethe/${l}.csv`, level: i + 1 }))), personal: true }, sentences(LANG, 10, "de-en")],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  grammar: GRAMMAR,
  baseForm,
  arrange: everydayFirst(USUAL_MEANING, { Freundin: "friend (female); girlfriend", Lift: "lift; elevator", Ober: "waiter", Zentrum: "centre" }),
  isPhrase: async (text) => (await bases(text)).length > 0 || !!(await NAMES.typed(text)) || (await findEntries(phrases(text), LANG)).size > 0, // steht auf, saudi-arabien
  async related(word, base) {
    if (base === word) return { form_of: (await bases(word)).filter((b) => b !== "der").slice(0, 2) }; // weiß: also from wissen
    const own = await firstEntry(word, LANG);
    return own ? { own_entry: own } : {};
  },
  explain: (senses) => explain(senses, LANG, bases),
  parts: compoundParts,
  alike: lookAlikes,
  commonness: (words) => commonInExamples(words, LANG),
  joinWords: joinVerbs,
  wiktionary: {
    keepsName: (e) => isPlace(e) || NAMES.keeps(e),
    notForms: new Set(["haben", "sein"]), // listed with every verb, since the perfect is made with them
    formMeaning,
    onlyAnother,
    hiddenLabel: /infinitive/,
    plainMeaning,
    // Tables repeat the same form for every case
    forms(e, word) {
      const seen = new Set<string>();
      return e.pos === "pron" && PERSONAL.has(word) ? [] : (e.forms ?? []).filter((f: any) => !seen.has(f.form) && seen.add(f.form)
        && !(e.pos === "noun" && f.tags?.length === 1 && f.tags[0] === "masculine")); // Autor is no form of Autorin
    },
    isSplitForm(pos, form, word) {
      const apart = form.match(/^[^\s]+ ([^\s]+)$/)?.[1]; // aufstehen: er steht auf
      return (pos === "verb" && !!apart && apart.length > 1 && word.startsWith(apart)) || (pos === "adj" && /^am [^\s]+$/.test(form)); // am besten
    },
    reading: (e, ipa) => [withArticle(e), ipa].filter(Boolean).join(" · ") || null,
    rank: (word, pos, senses, { form, name }) =>
      form && pos !== "noun" ? (pos === "article" ? -4 : -3) : germanRank(word, pos, senses) + (name || senses.every((s) => pointsTo(s)) ? 5 : 0),
  },
};
