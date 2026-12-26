import { readBody } from "#lib/server/body.ts";
import { updateErrors } from "#lib/server/dictionary-updates.ts";
import { json } from "@sveltejs/kit";
import { installPack, listPacks, removePack } from "#lib/server/dictionaries.ts";
import { matchFirstDeck } from "#lib/server/first-deck.ts";

export async function GET({ locals }) {
  const others = !!locals?.visitor || (!!locals?.user && !locals.user.admin); // they can't install any
  return json((await listPacks()).filter((p) => !others || p.installed).map((p) => ({ ...p, error: others ? undefined : updateErrors.get(p.id) })));
}

// Installs a dictionary add-on, streaming progress
export async function POST({ request }) {
  const { id, ifNewer } = await readBody(request, { id: "text" });
  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: object) => {
        if (open) controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      };
      try {
        const entries = await installPack(id, (p) => send({ status: "progress", ...p }), { ifNewer: ifNewer === true });
        updateErrors.delete(id);
        await matchFirstDeck();
        send({ status: "complete", entries });
      } catch (e: any) {
        console.error("[dictionaries] install failed:", e);
        send({ status: "error", error: e.message });
      }
      if (open) controller.close();
    },
    // Closing the page doesn't stop the install
    cancel() { open = false; },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}

export async function DELETE({ url }) {
  const id = url.searchParams.get("id");
  if (!id) return json({ error: "id required" }, { status: 400 });
  try {
    await removePack(id);
  } catch (e: any) {
    return json({ error: e.message }, { status: 409 });
  }
  return json({ deleted: true });
}
