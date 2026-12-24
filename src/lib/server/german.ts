// What is special about German: articles, capital letters, umlauts and words joined into one.
import { getDictDB } from "./dictionaries";
import { findEntries, type Entry } from "./lookup";
import type { WordPart } from "./article";

const ARTICLES: Record<string, string> = { m: "der", f: "die", n: "das" };
export const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// "das Haus, die Häuser" from a Wiktionary entry, or null when it isn't a noun with a known gender
export function withArticle(e: any): string | null {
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
export const plainMeaning = (word: string, pos: string): string | undefined => PLAIN[`${word} ${pos}`];
export const germanRank = (word: string, pos: string, senses: string[]) =>
  plainMeaning(word, pos) ? -5 : USUAL_POS[word] === pos || senses.some((s) => USUAL_SENSE[word]?.test(s)) ? -2 : 0;

const POSSESSIVES: Record<string, string> = { mein: "my", dein: "your", sein: "his, its", ihr: "her, their", Ihr: "your (polite)", unser: "our", euer: "your (plural)", kein: "no, not a" };
// What a form says itself: "accusative of ich: me", "form of sein: his, its". Other forms only lead to the word they come from.
export function formMeaning(pos: string, gloss: string, base: string): string | null {
  if ((pos === "det" || base === "kein") && POSSESSIVES[base]) return `form of ${base}: ${POSSESSIVES[base]}`;
  if (["pron", "article"].includes(pos) && / of \p{L}+(?:[:;]| \() ?/u.test(gloss)) return gloss;
  return /^(female|feminine) equivalent/.test(gloss) ? gloss : null;
}

// Countries, cities and rivers: "Germany (a country in Central Europe)". Surnames and first names have no meaning to learn.
export const isPlace = (e: any): boolean =>
  e.pos === "name" && (e.senses ?? []).some((s: any) => /^\p{Lu}[\p{L} -]+ \((?:an? |the |[^)]*(?:country|city|river|state|capital|continent))/u.test(s.glosses?.at(-1) ?? "") && !/surname|given name/.test(s.glosses.at(-1)));

// The table of each personal pronoun lists all the others
export const PERSONAL = new Set(["ich", "du", "er", "sie", "es", "wir", "ihr", "Sie"]);

// "Formerly standard spelling of muss which was…", "Switzerland … standard spelling of groß" → muss, groß.
// "Dative singular … forms of alles" is only a form too.
export function onlyAnother(gloss: string): string | null {
  return gloss.match(/^(?:former(?:ly)?|obsolete|superseded|nonstandard|archaic|dated|switzerland)\b[^:]*? spelling of (\p{L}+)/iu)?.[1]
    ?? gloss.match(/^(?:genitive|dative|accusative|nominative)\b[^:;]* of (\p{L}+) \(["“]/iu)?.[1] ?? null;
}

const UMLAUT: Record<string, string> = { a: "ä", o: "ö", u: "ü", A: "Ä", O: "Ö", U: "Ü" };
// The same word with one letter spelled in full: schon → schön
export const nearSpellings = (word: string) => [
  ...[...word].flatMap((c, i) => (UMLAUT[c] ? [word.slice(0, i) + UMLAUT[c] + word.slice(i + 1)] : [])),
  ...[...word.matchAll(/ss/g)].map((m) => `${word.slice(0, m.index)}ß${word.slice(m.index + 2)}`),
];
// How a word typed without ä, ö, ü and ß may be meant: schoen, gross, Maedchen, uber
export function fullSpellings(word: string): string[] {
  let all = [word];
  for (const [typed, letter] of [["ae", "ä"], ["oe", "ö"], ["ue", "ü"], ["Ae", "Ä"], ["Oe", "Ö"], ["Ue", "Ü"], ["ss", "ß"]]) {
    all = all.flatMap((w) => (w.includes(typed) ? [w.replaceAll(typed, letter), w] : [w]));
  }
  const digraphs = all.filter((w) => w !== word).slice(0, 32);
  return [...new Set([...digraphs, ...[word, ...digraphs].flatMap(nearSpellings)])].slice(0, 200);
}

const LINKS = ["", "s", "es", "n", "en", "er", "e"];

// The words joined into one: Krankenhausbett → Krankenhaus, Bett
export async function compoundParts(word: string): Promise<WordPart[]> {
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

// The words of a sentence, with split verbs put together: "stehe … auf" is one word whose `verb` is aufstehen
export async function joinVerbs(sentence: string, words: { text: string; index: number }[]): Promise<{ text: string; verb?: string }[]> {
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
  return words.flatMap(({ text }, i) => (used.has(i) ? [] : [{ text, verb: verbs.get(i) }]));
}
