import { json } from "@sveltejs/kit";
import { exportDeck, importDeck } from "#lib/server/deck-file.ts";

export async function GET({ url }) {
  const deck = await exportDeck(url.searchParams.get("deck_id") ?? "");
  if (!deck) return json({ error: "Deck not found" }, { status: 404 });
  const name = deck.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
  return new Response(JSON.stringify(deck), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="deck.kotobako.json"; filename*=UTF-8''${encodeURIComponent(name)}.kotobako.json`,
    },
  });
}

// `progress` false adds every card as new
export async function POST({ request }) {
  try {
    const body = await request.json();
    return json(await importDeck(body?.file, body?.progress !== false));
  } catch (e: any) {
    return json({ error: e instanceof SyntaxError ? "This isn't a Kotobako deck file" : e.message }, { status: 400 });
  }
}
