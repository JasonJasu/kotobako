// Keeps one person from using up what everyone shares: how much they may send, and how much is done for them at once.
import { json } from "@sveltejs/kit";

const running = new Map<string, number>();
// Takes a place, and returns how to give it back, or null when all are taken
export function atMost(who: string, most: number): (() => void) | null {
  const now = running.get(who) ?? 0;
  if (now >= most) return null;
  running.set(who, now + 1);
  let given = false;
  return () => {
    if (given) return;
    given = true;
    const left = running.get(who)! - 1;
    if (left) running.set(who, left); else running.delete(who);
  };
}

// Reads everything that is sent before any work starts. Returns the answer when it is too much, or null.
export async function readAll(event: { request: Request }, most: number): Promise<Response | null> {
  const { request } = event, tooMuch = () => json({ error: "That's too large to send at once" }, { status: 413 });
  if (Number(request.headers.get("content-length")) > most) return tooMuch();
  if (!request.body) return null;
  const parts: Uint8Array[] = [], reader = request.body.getReader();
  let size = 0;
  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.length;
      if (size > most) { reader.cancel().catch(() => {}); return tooMuch(); }
      parts.push(part.value);
    }
  } catch (e: any) {
    return e?.status === 413 ? tooMuch() : json({ error: "The request didn't arrive completely" }, { status: 400 });
  }
  const { url, method, headers, signal } = request;
  event.request = new Request(url, { method, headers, signal, body: size ? Buffer.concat(parts) : undefined });
  return null;
}

// Calls `done` once the answer has been sent, or nobody waits for it any more
export function whenRead(res: Response, done: () => void): Response {
  if (!res.body) { done(); return res; }
  const reader = res.body.getReader();
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const part = await reader.read();
        if (!part.done) return controller.enqueue(part.value);
        done();
        controller.close();
      } catch (e) { done(); controller.error(e); }
    },
    cancel(why) { done(); return reader.cancel(why); },
  });
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}
