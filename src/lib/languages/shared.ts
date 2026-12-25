// Rules that several languages share. Each language picks the ones it needs in its server.ts.
// They are functions, and not constants, because this file and those import each other.
import { baseWords, contentSize, findEntries, firstEntry, inLists, isForm, pointsTo, usage, type BaseRow, type FoundWord, type Prefer } from "#lib/server/entries.ts";
import { rules, type Arranged } from "./server";

// ── Looking up ──────────────────────────────────────────────────────────

export function capital(word: string): string { return word.charAt(0).toUpperCase() + word.slice(1); }

// The word itself, or the one it is a form of. Words in `asForm` are listed on their own too, but are better known as a form: est isn't "east".
export async function formOrWord(word: string, lang: string, asForm: Set<string>, prefer?: Prefer): Promise<string | null> {
  for (const form of new Set([word, word.toLowerCase()])) {
    const own = await isForm(form, lang);
    if (own && !asForm.has(form)) return form;
    const [base] = await baseWords(form, lang, prefer);
    if (base) return base;
    if (own) return form;
  }
  return null;
}

// Phones write the first letter as a capital, and so does every sentence: Apple is an apple, and not the company.
// Turkey, March and other names that people learn keep theirs.
const LEARNT_NAME = /\b(?:country|nation|continent|capital|city|month|day of the week|language)\b|^(?:Of|From|Relating|Pertaining)\b.{0,40}\b(?:from|of|to|in) (?:the )?\p{Lu}/u;
// `isName` knows the names that are learnt. Others give way to a word of the level lists: Moist is a place in Switzerland, but moist is meant.
export async function smallLetters(word: string, lang: string, isName: (word: string) => boolean = () => false): Promise<string> {
  const small = word.toLowerCase();
  if (small === word || !/^\p{Lu}[\p{Ll}\p{M}'’-]*$/u.test(word)) return word;
  const entries = await findEntries([word, small], lang), own = entries.get(word)?.[0], inList = rules(lang).levelSpelling?.(small) ?? small;
  if (!isName(word) && entries.has(small) && (await inLists([inList], lang)).listed.has(inList)) return small;
  if (own && LEARNT_NAME.test(JSON.parse(own.senses)[0])) return word;
  const [base] = entries.has(small) ? [small] : await baseWords(small, lang); // Friends: friend
  if (!base) return word;
  if (!own) return entries.has(small) || !(await baseWords(word, lang)).length ? small : inFavour();
  if (/\bletter-case form\b/.test(JSON.parse(own.senses)[0])) return small;
  return inFavour();

  async function inFavour() {
    const { listed, has } = await inLists([word, base], lang);
    if (listed.has(word)) return word;
    if (has) return listed.has(base) ? small : word;
    return (await contentSize(base, lang)) > 2 * (await contentSize(word, lang)) ? small : word;
  }
}

// Of the words with this form, the one people use: casas are houses, though it's also a form of casar.
// `rarer` says how much rarer this form of a verb is than that of a noun. `formOf` has the exceptions.
export function mostUsed(lang: string, rarer: (form: string, verb: string) => number, formOf: Record<string, string> = {}): Prefer { return async (all, form) => {
  if (formOf[form]) return all.find((r) => r.lemma === formOf[form]);
  const bare = (word: string) => word.normalize("NFD").replace(/\u0301/g, ""); // ocasión, ocasiones
  const isPlural = (r: BaseRow) => { const w = bare(r.lemma); return [w + "s", w + "es", w + "x", w.replace(/z$/, "ces")].includes(bare(form)); };
  const often = all.filter((r) => Number(r.n) > 1 || isPlural(r)), rows = often.length ? often : all; // listed once is often dialect
  const lemmas = rows.map((r) => r.lemma), entries = await findEntries(lemmas, lang), { uses, listed } = await usage(lemmas, lang);
  const kind = (r: BaseRow) => entries.get(r.lemma)?.[0].word_class ?? "", isVerb = (r: BaseRow) => !!entries.get(r.lemma)?.some((e) => e.word_class === "verb");
  // The infinitive is only a small part of the uses of a verb in sentences
  const used = (r: BaseRow) => (uses.get(r.lemma) || 0.01) * (isVerb(r) && !listed ? 4 : 1);
  const mostly = (list: BaseRow[]) => list.reduce((a, b) => (used(b) > used(a) * 50 ? b : a), list[0]);
  const verb = mostly(rows.filter(isVerb)), nouns = rows.filter((r) => !isVerb(r) && ["noun", "adjective"].includes(kind(r)));
  // hijas is the plural of hija before it is one of hijo
  const single = nouns.find((r) => isPlural(r) && uses.get(r.lemma) && used(r) * 20 >= used(nouns[0])), noun = single ?? mostly(nouns);
  const [first] = rows;
  if (isVerb(first)) {
    // pasas isn't the plural of paso, but cortas is one of corto
    const fits = noun && (isPlural(noun) || kind(noun) === "adjective" || !form.endsWith("s"));
    return fits && used(verb) <= used(noun) * rarer(form, verb.lemma) ? noun : verb;
  }
  if (!nouns.includes(first)) return first; // моя is of мой, never of мыть
  return verb && kind(first) === "noun" && rarer(form, verb.lemma) <= 2 && used(verb) > used(noun) * 10 ? verb : noun;
}; }

// The first of these spellings that the dictionary has, or that is a form of a word it has
export async function firstKnown(spellings: string[], lang: string, prefer?: Prefer): Promise<string | null> {
  const known = await findEntries(spellings, lang);
  const own = [...new Set(spellings)].filter((s) => known.has(s));
  if (own.length) { const { listed } = own.length > 1 ? await inLists(own, lang) : { listed: null }; return own.find((s) => listed?.has(s)) ?? own[0]; } // generale is générale, not a form of gêner
  for (const s of spellings) {
    const [base] = await baseWords(s, lang, prefer);
    if (base) return base;
  }
  return null;
}

// What else the typed form is
export async function relatedForms(word: string, base: string, lang: string, prefer?: Prefer) {
  const form_of = (await baseWords(word, lang, prefer)).filter((b) => b !== base).slice(0, 2);
  if (base === word) return { form_of };
  const own = await firstEntry(word.toLowerCase(), lang);
  return { form_of, ...(own && { own_entry: own }) };
}

type Accents = Record<string, string>; // letter → the same with accents

// How a word typed without some of its accents may be meant, those with the fewest first: ecole → école
export function withAccents(word: string, accents: Accents, most = 1500): string[] {
  const found: string[] = [];
  let level: [word: string, from: number][] = [[word, 0]];
  for (let step = 0; step < 3 && level.length && found.length < most; step++) {
    level = level.flatMap(([w, from]) => [...w].flatMap((c, i): [string, number][] =>
      i < from ? [] : [...(accents[c] ?? "")].map((a) => [w.slice(0, i) + a + w.slice(i + 1), i + 1])));
    found.push(...level.map(([w]) => w));
  }
  return found.slice(0, most);
}

// Words that differ from what was typed only in their accents: cote, côte, côté
export async function accentTwins(typed: string, word: string, lang: string, accents: Accents): Promise<FoundWord[]> {
  const plain = Object.fromEntries(Object.entries(accents).flatMap(([c, all]) => [...all].map((a) => [a, c])));
  const bare = [...typed.toLowerCase()].map((c) => plain[c] ?? c).join("");
  const tries = [bare, ...withAccents(bare, accents, 400)].filter((w) => w !== word && w !== typed.toLowerCase());
  const entries = await findEntries(tries, lang);
  return tries.flatMap((w) => (entries.has(w) ? [entries.get(w)![0]] : [])).filter((e) => !pointsTo(JSON.parse(e.senses)[0])).slice(0, 4)
    .map((e) => ({ entry_id: e.id, word: e.word, reading: e.reading, translation: JSON.parse(e.senses)[0] }));
}

// Wiktionary starts with the oldest meaning, which is often one nobody uses any more: "(obsolete) To conquer", "(archaic) noble"
const OLD = /^\((?!for non-|the general meaning|[^)]*except in archaic)(?:vulgar\b(?! in)|offensive\b|[^)]*\b(?:obsolete|archaic|dated|rare|historical|historically|slang|dialectal)\b)[^)]*\)/;
const isOld = (e: Arranged) => OLD.test(JSON.parse(e.senses)[0]);

// Meanings and entries that people use first, the others last
export function oldLast<T extends Arranged>(entries: T[]): T[] {
  const sorted = entries.map((e) => {
    if (!e.senses.includes('"(')) return e;
    const all = (JSON.parse(e.senses) as string[]).map((s) => s.replace(/^\(heading(?:, [^)]*)?\) (?=.)/, "")), old = all.filter((s) => OLD.test(s));
    return { ...e, senses: JSON.stringify(old.length < all.length ? [...all.filter((s) => !OLD.test(s)), ...old] : all) };
  });
  return [...sorted.filter((e) => !isOld(e)), ...sorted.filter(isOld)];
}

// The same, with meanings written by hand for words where that isn't enough
export function everydayFirst(usual: UsualMeanings = new Map(), meanings: Record<string, string> = {}) { return <T extends Arranged>(form: string, entries: T[]): T[] => {
  const arranged = usualFirst(usual, form, entries);
  if (arranged) return arranged;
  const [first, ...rest] = oldLast(entries), meaning = Object.hasOwn(meanings, form) && meanings[form];
  return meaning && first ? [{ ...first, senses: JSON.stringify([meaning, ...JSON.parse(first.senses)]) }, ...rest] : [first, ...rest].filter(Boolean);
}; }

// Lines of a word, how the meaning to start with begins (or "@noun" for the first noun), and what to say instead of it: "address|(obsolete) Guidance|where someone lives"
export type UsualMeanings = Map<string, { start: string; meaning?: string }>;
export function usualMeanings(lines: string): UsualMeanings {
  return new Map(lines.trim().split("\n").map((line) => { const [word, start, meaning] = line.split("|"); return [word, { start, meaning }]; }));
}
// The entry with that meaning first, and the meaning first in it. Null for other words.
export function usualFirst<T extends Arranged>(usual: UsualMeanings, form: string, entries: T[]): T[] | null {
  const wanted = usual.get(form);
  if (!wanted) return null;
  const { start, meaning } = wanted, fits = (s: string) => s.startsWith(start) || s.replace(/^(?:\((?:[^()]|\([^()]*\))*\) )+/, "").startsWith(start); // (time) minute
  const kind = start.startsWith("@") && start.slice(1); // "@noun": the first entry that is a noun
  const at = entries.findIndex((e) => (kind ? e.word_class === kind : (JSON.parse(e.senses) as string[]).some(fits)));
  if (at < 0) return null;
  const [first] = oldLast([entries[at]]), senses: string[] = JSON.parse(first.senses), sense = kind ? 0 : senses.findIndex(fits);
  return [{ ...first, senses: JSON.stringify(meaning ? [meaning, ...senses] : [senses[sense], ...senses.filter((_, i) => i !== sense)]) }, ...oldLast(entries.filter((_, i) => i !== at))];
}

// ── Reading Wiktionary ──────────────────────────────────────────────────

// Countries, cities and rivers: "Germany (a country in Central Europe)". Surnames and first names have no meaning to learn.
export function isPlace(e: any): boolean {
  return e.pos === "name" && (e.senses ?? []).some((s: any) => /^\p{Lu}[\p{L} ,-]+ \((?:an? |the |[^)]*(?:country|city|river|state|capital|continent))/u.test(s.glosses?.at(-1) ?? "") && !/surname|given name/.test(s.glosses.at(-1)));
}

// "misspelling of día", "alternative spelling of ещё (ješčó)": the word this is only another spelling of
export function otherSpelling(gloss: string): string | null {
  return gloss.match(/^[\p{L}\d' ,-]*?\b(?:mis)?spelling of [“"]?(\p{L}[\p{L}\p{M}'’-]*)(?=$|[”".:;,]| \()/iu)?.[1] ?? null;
}

// Forms of pronouns that say what they mean: "accusative of yo: me", "feminine of le: the"
export function saysMeaning(pos: string, gloss: string): string | null { return (["pron", "article"].includes(pos) && / of [^:;]+[:;] \S/.test(gloss) ? gloss : null); }

// The gender of a noun, from the line above its meanings: "gens m pl (plural only)", "élève m or f by sense"
export interface Gender { m: boolean; f: boolean; plural: boolean; people: boolean } // `people`: it depends on who is meant
export function gender(e: any): Gender | null {
  if (e.pos !== "noun") return null;
  const line = String(e.head_templates?.[0]?.expansion ?? "").slice(e.word.length);
  const found = line.match(/^ ([mf])( pl)?(?: or ([mf])( pl)?)?(?= |$)/);
  if (!found) return null;
  const all = [found[1], found[3]];
  return { m: all.includes("m"), f: all.includes("f"), plural: !!found[2], people: / by sense/.test(line) };
}

// Everyday entries first, where Wiktionary starts with another. `usual` has the part of speech to show for a word.
export function everydayRank(usual: Record<string, string>, plain: Record<string, string>) {
  return (word: string, pos: string, senses: string[], { form, name }: { form: boolean; name: boolean }): number =>
    (plain[`${word} ${pos}`] ? -5 : usual[word] === pos ? -4 : form && pos !== "noun" ? -3 : 0)
    + (name || senses.every((s) => pointsTo(s)) ? 5 : /\bname of the (?:(?:Latin|Cyrillic)[ -]script )?letter\b/i.test(senses[0]) ? 10 : 0);
}
