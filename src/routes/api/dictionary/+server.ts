import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { conjugation, present } from "#lib/server/present.ts";
import { wordParts } from "#lib/server/article.ts";
import { compoundParts } from "#lib/server/german.ts";
import { findNames, nameCard } from "#lib/server/names.ts";
import { similarWords } from "#lib/server/similar.ts";
import { getDB } from "#lib/server/db.ts";
import { findCard } from "#lib/server/study.ts";
import { toHiragana } from "#lib/romaji.ts";
import { containing, detectLanguage, findBaseForm, hasDictionary, lookAlikes, lookup, saveCard, searchEnglish, searchRomaji, splitWords, suggest, typedLanguage } from "#lib/server/lookup.ts";

const LATIN = ["French", "Spanish", "Indonesian", "German"];

async function lookupWord(word: string, lang: string | null, entry?: number) {
  const language = await detectLanguage(word, lang);
  const data = await lookup(word, language, entry);
  if (data) {
    const inDeck = await getDB().execute({
      sql: "SELECT c.reading FROM cards c JOIN decks d ON d.id=c.deck_id WHERE c.word=? AND c.language=? AND d.deleted_at IS NULL",
      args: [data.word, language],
    });
    return { ...(await present(data)), conjugation: data.language === "Japanese" ? await conjugation(data) : null, in_deck: inDeck.rows.some((r) => !r.reading || !data.reading || toHiragana(String(r.reading)) === toHiragana(data.reading)) };
  }
  if (!(await hasDictionary(language))) {
    return { word, language, code: "no_dictionary", error: `No ${language} dictionary installed` };
  }
  const suggestions = await suggest(word, language);
  // A short kana word that resembles another is a typo, and splitting it gives nonsense
  const typo = suggestions.length > 0 && /^[\u3040-\u30FF]{1,7}$/.test(word);
  return { word, language, code: "not_found", error: "Not in the dictionary", suggestions, parts: language === "German" ? await compoundParts(word) : language === "Japanese" && !typo ? await wordParts(word) : [] };
}

// One word → its data; several → an array in the same order. Misses carry an `error`.
// A Japanese miss lists the words inside it as `parts`; `containing` has longer words with this one in them.
// `english` has words that mean what was typed, if it is also an English word.
// `alike` has German words with the same letters: schon, schön.
// `names` are people and places; code "name" means it's only a name.
// Latin text that isn't a word in the language is searched as English and romaji → { matches }.
export async function GET({ url }) {
  const text = (url.searchParams.get("word") ?? "").replace(/[\uFF61-\uFF9F]+/g, (kana) => kana.normalize("NFKC")); // half-width: ｷﾘｽﾄ
  const deckLang = url.searchParams.get("lang");
  const lang = await typedLanguage(text, deckLang);
  const words = await splitWords(text, lang ?? "Japanese");
  if (!words.length) return json({ error: "word required" }, { status: 400 });
  const query = text.trim().replace(/\s+/g, " ");
  if (lang && lang !== "English" && /^[\x20-\x7Eāēōūâêôû]*[a-z][\x20-\x7Eāēōūâêôû]*$/i.test(query) && (await hasDictionary(lang))) {
    const direct = await Promise.all(words.map((w) => findBaseForm(w, lang, false)));
    // "to eat" is English, even where "to" and "eat" are words too
    const phrase = words.length > 1 && LATIN.includes(lang) && direct.some(Boolean) && (await searchEnglish(query, lang)).some((m) => m.exact);
    if (phrase || !direct.some(Boolean)) {
      const english = await searchEnglish(query, lang);
      const romaji = lang === "Japanese" ? await searchRomaji(query) : [];
      // "sake" is both: words that mean exactly that come first, then words read that way
      const all = [...english.filter((m) => m.exact).slice(0, romaji.length ? 5 : 20), ...romaji, ...english];
      const matches = all.filter((m, i) => all.findIndex((x) => x.entry_id === m.entry_id) === i).slice(0, 20);
      const names = lang === "Japanese" ? await findNames(query) : [];
      // makanannya is no English word, so what is left of it without its endings is a better answer than a loose match
      const guessed = ["Indonesian", "German"].includes(lang) && words.length === 1 && !matches.some((m) => m.exact) && (await findBaseForm(words[0], lang));
      if (!guessed && (matches.length || names.length)) return json({ query, language: lang, matches, names });
    }
  }
  if (words.length === 1) {
    const data = await lookupWord(words[0], lang, Number(url.searchParams.get("entry")) || undefined);
    const names = data.language === "Japanese" ? await findNames(words[0]) : [];
    if ("error" in data) {
      const found = names.length && data.code === "not_found" ? { ...data, code: "name", suggestions: [], parts: [] } : data;
      return json({ ...found, names, containing: await containing(data.word, data.language) }, { status: 404 });
    }
    const similar = data.language === "Japanese" && data.entry_id ? await similarWords(data.entry_id, data.reading, data.word) : null;
    // "cat" is paint in Indonesian, but may have been meant in English
    const english = LATIN.includes(data.language) ? (await searchEnglish(query, data.language)).filter((m) => m.exact && m.entry_id !== data.entry_id).slice(0, 5) : [];
    const alike = data.language === "German" ? await lookAlikes(words[0], data.word) : [];
    return json({ ...data, similar, names, english, alike, containing: await containing(data.word, data.language, data.entry_id) });
  }
  const results = [];
  for (const w of words) results.push(await lookupWord(w, await typedLanguage(w, deckLang)));
  return json(results);
}

// Save a word to a deck. `edits` carries the user's own meaning/translation, if they changed them; `name` is the reading of a name.
export async function POST({ request }) {
  const db = getDB();
  const { word, deck_id, edits, entry, name } = await readBody(request, { word: "text", deck_id: "text", name: "text?" });
  const deck = (await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] })).rows[0];
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });

  let data: any = name ? { word, language: deck.language, code: "not_found", error: "Not in the name dictionary" } : await lookupWord(word, String(deck.language), Number(entry) || undefined);
  if (data.error && deck.language === "Japanese") {
    const names = await findNames(word);
    const found = name ? names.find((n) => n.word === word && n.reading === name) : names[0];
    if (found) data = nameCard(found);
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
