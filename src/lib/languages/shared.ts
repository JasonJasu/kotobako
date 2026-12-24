// Rules that several languages share. Each language picks the ones it needs in its server.ts.
import { baseWords, findEntries, firstEntry, isForm, pointsTo, type BaseRow, type FoundWord } from "#lib/server/entries.ts";

// ── Looking up ──────────────────────────────────────────────────────────

export const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

type Prefer = (rows: BaseRow[], form: string) => BaseRow | undefined;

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

// The first of these spellings that the dictionary has, or that is a form of a word it has
export async function firstKnown(spellings: string[], lang: string): Promise<string | null> {
  const known = await findEntries(spellings, lang);
  const own = spellings.find((s) => known.has(s));
  if (own) return own;
  for (const s of spellings) {
    const [base] = await baseWords(s, lang);
    if (base) return base;
  }
  return null;
}

// What else the typed form is
export async function relatedForms(word: string, base: string, lang: string) {
  if (base === word) return { form_of: (await baseWords(word, lang)).slice(0, 2) };
  const own = await firstEntry(word.toLowerCase(), lang);
  return own ? { own_entry: own } : {};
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

// ── Reading Wiktionary ──────────────────────────────────────────────────

// Countries, cities and rivers: "Germany (a country in Central Europe)". Surnames and first names have no meaning to learn.
export const isPlace = (e: any): boolean =>
  e.pos === "name" && (e.senses ?? []).some((s: any) => /^\p{Lu}[\p{L} ,-]+ \((?:an? |the |[^)]*(?:country|city|river|state|capital|continent))/u.test(s.glosses?.at(-1) ?? "") && !/surname|given name/.test(s.glosses.at(-1)));

// "misspelling of día", "alternative spelling of ещё (ješčó)": the word this is only another spelling of
export const otherSpelling = (gloss: string): string | null =>
  gloss.match(/^[\p{L}\d' ,-]*?\b(?:mis)?spelling of [“"]?(\p{L}[\p{L}\p{M}'’-]*)(?=$|[”".:;,]| \()/iu)?.[1] ?? null;

// Forms of pronouns that say what they mean: "accusative of yo: me", "feminine of le: the"
export const saysMeaning = (pos: string, gloss: string): string | null => (["pron", "article"].includes(pos) && / of [^:;]+[:;] \S/.test(gloss) ? gloss : null);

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
