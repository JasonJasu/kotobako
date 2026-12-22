import { getDB } from "$lib/server/db";
import { detectLanguage, hasDictionary, lookup, saveCard, suggest } from "$lib/server/lookup";
import { getJapaneseReading } from "$lib/server/reading";

export async function POST({ request }) {
  // confirmed = words to add even though the dictionary doesn't have them
  const { words, deck_id, confirmed } = await request.json();
  const confirmedSet = new Set<string>(confirmed ?? []);
  const wordList = (words as string).split(/[\s\u3000]+/).filter(Boolean);
  const total = wordList.length;
  const db = getDB();
  const deckRow = await db.execute({ sql: "SELECT language FROM decks WHERE id=?", args: [deck_id] });
  const deckLang = String(deckRow.rows[0]?.language ?? "Japanese");
  const existing = new Set(
    (await db.execute({ sql: "SELECT word FROM cards WHERE deck_id=?", args: [deck_id] })).rows.map((r) => String(r.word)),
  );

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: object) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      let processed = 0;
      for (const word of wordList) {
        try {
          const lang = await detectLanguage(word, deckLang);
          const data = existing.has(word) ? null : await lookup(word, lang);
          if (existing.has(word) || (data && existing.has(data.word))) {
            send({ status: "skipped", word, processed: ++processed, total });
          } else if (data) {
            await saveCard(deck_id, data);
            existing.add(data.word);
            send({ status: "done", word: data.word, originalWord: data.originalWord, processed: ++processed, total });
          } else if (confirmedSet.has(word)) {
            // Blank card: the user fills in the meaning from the Manage tab
            const reading = lang === "Japanese" ? await getJapaneseReading(word) : null;
            await saveCard(deck_id, {
              word, language: lang, reading, meaning: "", translation: "", examples: [], words: [],
              difficulty_hint: "intermediate", frequency_hint: "sometimes", word_class: "other",
            });
            existing.add(word);
            send({ status: "done", word, processed: ++processed, total });
          } else if (!(await hasDictionary(lang))) {
            send({ status: "error", word, error: `No ${lang} dictionary installed. Add one in the 辞書 tab.`, processed: ++processed, total });
          } else {
            send({ status: "not_found", word, suggestions: await suggest(word, lang), processed: ++processed, total });
          }
        } catch (e: any) {
          send({ status: "error", word, error: e.message, processed: ++processed, total });
        }
      }
      send({ status: "complete", total });
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}
