import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { present } from "#lib/server/present.ts";
import { getDB } from "#lib/server/db.ts";
import { findCard } from "#lib/server/study.ts";
import { toHiragana } from "#lib/languages/japanese/romaji.ts";
import { findEntries, listed } from "#lib/server/entries.ts";
import { containing, detectLanguage, findBaseForm, hasDictionary, lookup, saveCard, searchEnglish, splitWords, suggest, typedLanguage } from "#lib/server/lookup.ts";

// Written like English, so what was typed may have been meant in either
const likeEnglish = (lang: string) => language(lang).latin && !language(lang).explainsItself;
// Typed in Latin letters, with the marks of romaji or pinyin: rāmen, nǐ hǎo. In a language with Latin letters, é and ö are its own.
const inLatin = (text: string, lang: string) => /[a-z]/i.test(text) && (language(lang).latin ? /^[\x20-\x7Eāēōūâêôû]*$/i : /^[\x20-\x7E\p{Script=Latin}\p{M}’ʹʺ]*$/u).test(text);

// A word that the language itself writes in Latin letters: DVD. Wiktionary also lists some words by how they sound, such as saram, in small letters.
async function ownInLatin(word: string, lang: string) {
  const own = await listed(word, lang);
  if (!own || !rules(lang).wiktionary) return own;
  return (await findEntries([own], lang)).get(own)!.some((e) => /[A-Z]/.test(e.word) && e.word.toLowerCase() === word.toLowerCase()) ? own : null;
}

async function lookupWord(word: string, lang: string | null, entry?: number, typed = false) {
  const found = await detectLanguage(word, lang);
  const { conjugation, parts } = rules(found);
  const data = await lookup(word, found, entry, typed);
  if (data) {
    const inDeck = await getDB().execute({
      sql: "SELECT c.reading FROM cards c JOIN decks d ON d.id=c.deck_id WHERE c.word IN (?,?) AND c.language=? AND d.deleted_at IS NULL",
      args: [data.word, data.sound ?? data.word, found],
    });
    return { ...(await present(data)), conjugation: (await conjugation?.(data)) ?? null, in_deck: inDeck.rows.some((r) => !r.reading || !data.reading || toHiragana(String(r.reading)) === toHiragana(data.reading)) };
  }
  if (!(await hasDictionary(found))) {
    return { word, language: found, code: "no_dictionary", error: `No ${found} dictionary installed` };
  }
  const suggestions = await suggest(word, found);
  return { word, language: found, code: "not_found", error: "Not in the dictionary", suggestions, parts: (await parts?.(word, suggestions)) ?? [] };
}

// One word → its data; several → an array in the same order. Misses carry an `error`.
// A miss may list the words inside it as `parts`; `containing` has longer words with this one in them.
// `english` has words that mean what was typed, if it is also an English word.
// `alike` has words that are easily confused with it: schon, schön.
// `names` are people and places; code "name" means it's only a name.
// Latin text that isn't a word in the language is searched as English, and as the language in Latin letters → { matches }.
export async function GET({ url }) {
  const text = (url.searchParams.get("word") ?? "").replace(/[\uFF61-\uFF9F]+/g, (kana) => kana.normalize("NFKC")); // half-width: ｷﾘｽﾄ
  const deckLang = url.searchParams.get("lang");
  const lang = await typedLanguage(text, deckLang);
  const words = await splitWords(text, lang ?? "Japanese");
  if (!words.length) return json({ error: "word required" }, { status: 400 });
  const query = text.trim().replace(/\s+/g, " ");
  if (lang && !language(lang).explainsItself && inLatin(query, lang) && (await hasDictionary(lang))) {
    const direct = await Promise.all(words.map((w) => (language(lang).latin ? findBaseForm(w, lang, false) : ownInLatin(w, lang))));
    // "to eat" is English, even where "to" and "eat" are words too
    const phrase = words.length > 1 && likeEnglish(lang) && direct.some(Boolean) && (await searchEnglish(query, lang)).some((m) => m.exact);
    if (phrase || !direct.some(Boolean)) {
      const english = await searchEnglish(query, lang);
      const typed = (await rules(lang).searchTyped?.(query, !english.length)) ?? [];
      // "sake" is both: words that mean exactly that come first, then words read that way
      const all = [...english.filter((m) => m.exact).slice(0, typed.length ? 5 : 20), ...typed, ...english];
      const matches = all.filter((m, i) => all.findIndex((x) => x.entry_id === m.entry_id) === i).slice(0, 20);
      const names = (await rules(lang).names?.find(query)) ?? [];
      // makanannya is no English word, so what is left of it without its endings is a better answer than a loose match
      const guessed = language(lang).latin && words.length === 1 && !matches.some((m) => m.exact) && (await findBaseForm(words[0], lang));
      if (!guessed && (matches.length || names.length)) return json({ query, language: lang, matches, names });
      // wo ai ni: no word of its own, but each part is one
      const each = words.length > 1 ? await Promise.all(words.map(async (w) => (await rules(lang).searchTyped?.(w, true))?.[0])) : [];
      if (each.length && each.every((m) => m)) return json({ query, language: lang, matches: each.filter((m, i) => each.findIndex((x) => x!.entry_id === m!.entry_id) === i), names });
    }
  }
  if (words.length === 1) {
    const data = await lookupWord(words[0], lang, Number(url.searchParams.get("entry")) || undefined, true);
    const { alike, names: known, similar } = rules(data.language);
    const names = (await known?.find(words[0])) ?? [];
    if ("error" in data) {
      const found = names.length && data.code === "not_found" ? { ...data, code: "name", suggestions: [], parts: [] } : data;
      return json({ ...found, names, containing: await containing(data.word, data.language) }, { status: 404 });
    }
    // "cat" is paint in Indonesian, but may have been meant in English
    const english = likeEnglish(data.language) ? (await searchEnglish(query, data.language)).filter((m) => m.exact && m.entry_id !== data.entry_id).slice(0, 5) : [];
    return json({
      ...data, similar: (data.entry_id && (await similar?.(data.entry_id, data.reading, data.word))) || null, names, english,
      alike: (await alike?.(words[0], data.word)) ?? [], containing: await containing(data.word, data.language, data.entry_id),
    });
  }
  const results = [];
  for (const w of words) results.push(await lookupWord(w, await typedLanguage(w, deckLang), undefined, true));
  return json(results);
}

// Save a word to a deck. `edits` carries the user's own meaning/translation, if they changed them; `name` is the reading of a name.
export async function POST({ request }) {
  const db = getDB();
  const { word, deck_id, edits, entry, name } = await readBody(request, { word: "text", deck_id: "text", name: "text?" });
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });

  let data: any = name ? { word, language: deck.language, code: "not_found", error: "Not in the name dictionary" } : await lookupWord(word, String(deck.language), Number(entry) || undefined);
  const known = rules(String(deck.language)).names;
  if (data.error && known) {
    const names = await known.find(word);
    const found = name ? names.find((n) => n.word === word && n.reading === name) : names[0];
    if (found) data = known.card(found);
  }
  if (data.error) return json(data, { status: 404 });
  const own = {
    ...(typeof edits?.meaning === "string" && { meaning: edits.meaning }),
    ...(typeof edits?.translation === "string" && { translation: edits.translation }),
  };

  const existing = await findCard(deck_id, data.word, data.reading);
  if (existing) {
    if (Object.keys(own).length) {
      await db.execute({
        sql: "UPDATE cards SET meaning=?, translation=? WHERE id=?",
        args: [own.meaning ?? existing.meaning, own.translation ?? existing.translation, existing.id],
      });
    }
    return json({ id: existing.id, word: data.word, already: true });
  }
  return json({ id: await saveCard(deck_id, { ...data, ...own }), word: data.word });
}
