import { json } from "@sveltejs/kit";
import { readBody } from "#lib/server/body.ts";
import { getDB } from "#lib/server/db.ts";
import { detectLanguage, hasDictionary, lookup, saveCard, splitWords, suggest } from "#lib/server/lookup.ts";
import { rules } from "#lib/languages/server.ts";
import { hasCard } from "#lib/server/study.ts";
import { toHiragana } from "#lib/languages/japanese/romaji.ts";
import { breathe, MOST_WORDS, tooMany } from "#lib/server/pace.ts";

export async function POST({ request }) {
  // confirmed = words to add even though the dictionary doesn't have them
  const { words, deck_id, confirmed } = await readBody(request, { words: "text", deck_id: "text", confirmed: "list?" });
  const confirmedSet = new Set<string>(confirmed ?? []);
  const db = getDB();
  const deckRow = await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] });
  if (!deckRow.rows.length) return json({ error: "Deck not found" }, { status: 404 });
  const deckLang = String(deckRow.rows[0].language);
  const pieces = Number.isFinite(MOST_WORDS) ? words.split(/[\s,，、;；]+/).length : 0;
  if (pieces > MOST_WORDS) return json({ error: tooMany("words", pieces, MOST_WORDS) }, { status: 413 });
  const wordList = await splitWords(words, deckLang);
  const total = wordList.length;

  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: object) => { if (open) controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`)); };
      let processed = 0;
      for (const typed of wordList) {
        await breathe();
        if (!open) return; // nobody is waiting for it any more
        const [word, reading] = rules(deckLang).splitReading?.(typed) ?? [typed, null];
        try {
          const lang = await detectLanguage(word, deckLang);
          const { guessReading, names: allNames } = rules(lang);
          let data = await lookup(word, lang);
          const isRead = (r: string | null) => !reading || toHiragana(r ?? word) === toHiragana(reading);
          let others: string[] = [];
          if (data && !isRead(data.reading)) {
            const other = data.others.find((o) => isRead(o.reading));
            others = [data.reading, ...data.others.map((o) => o.reading)].filter((r) => r !== null);
            data = other ? await lookup(data.word, lang, other.entry_id) : null;
          }
          // Not an ordinary word: perhaps a name. A typo can match a rare one, so only a sure match is added;
          // the others are offered.
          const names = data || !allNames ? [] : (await allNames.find(word)).filter((n) => !reading || (n.word === word && isRead(n.reading)));
          const near = data || others.length ? [] : await suggest(word, lang);
          const [name] = names;
          const isKana = /^[\u3040-\u30FF]+$/.test(word);
          const known = names.length === 1 && name.kinds.includes("person"); // someone in particular: 宮崎駿
          const sure = name?.word === word && (!!reading || ((name.usual || known) && !(isKana && near.length)));
          if (sure) data = { ...allNames!.card(name), others: [] };
          if (await hasCard(deck_id, data ?? { word, language: lang, reading })) {
            send({ status: "skipped", word: typed, processed: ++processed, total });
          } else if (data) {
            await saveCard(deck_id, data);
            send({ status: "done", word: data.word, originalWord: data.originalWord, name: sure ? `${name.reading}, ${data.translation}` : undefined, processed: ++processed, total });
          } else if (confirmedSet.has(typed)) {
            // Blank card: the user fills in the meaning on the Decks page
            const kana = reading ?? (await guessReading?.(word)) ?? null;
            await saveCard(deck_id, {
              word, language: lang, reading: kana, meaning: "", translation: "", examples: [], words: [],
              difficulty_hint: "intermediate", frequency_hint: "sometimes", word_class: "other",
            });
            send({ status: "done", word, processed: ++processed, total });
          } else if (!(await hasDictionary(lang))) {
            send({ status: "error", word: typed, error: `No ${lang} dictionary installed. Add one on the Dictionary page.`, processed: ++processed, total });
          } else {
            send({ status: "not_found", word: typed, suggestions: others.length ? [...new Set(others)].slice(0, 4).map((r) => `${word}（${r}）`) : near, names: names.slice(0, 3).map((n) => ({ word: `${n.word}（${n.reading}）`, meaning: allNames!.card(n).meaning })), processed: ++processed, total });
          }
        } catch (e: any) {
          send({ status: "error", word: typed, error: e.message, processed: ++processed, total });
        }
      }
      send({ status: "complete", total });
      if (open) controller.close();
    },
    cancel() { open = false; },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}
