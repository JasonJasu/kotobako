// A public preview: everyone can look words up and try a sample deck, and nobody can change anything.
// Turned on with KOTOBAKO_PREVIEW=1. It has a data file of its own, so it never opens anyone's cards.
import { json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";

export const PREVIEW = /^(1|true|yes|on)$/i.test(process.env.KOTOBAKO_PREVIEW ?? "");

// The Kotobako with accounts where visitors can sign up, or null. Passwords are typed there, so it has to be https, except on this computer.
export function accountsAddress(typed = process.env.KOTOBAKO_ACCOUNTS_URL): string | null {
  const url = URL.parse(typed?.trim() ?? "");
  return url && (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost")) ? url.origin : null;
}

// Only these are answered, and only when asked to read. Anything added to the API later stays closed until it is listed here.
const OPEN = new Set(["audio", "cards", "decks", "dictionaries", "dictionary", "grammar", "kanji", "kanji/parts", "settings", "stats", "strokes", "voices"]);
const CLOSED_PAGES = /^\/(decks|progress|settings|login)(\/|$)/;
const LONGEST = 100; // characters in one look-up
const EACH = 120; // requests a minute for one visitor
const AT_ONCE = 30; // requests being answered, for all visitors together

// The address as the router reads it: /%61pi/decks is /api/decks too, so what is allowed has to be decided about that
export function pathOf(url: URL): string {
  try { return url.pathname.split("%25").map(decodeURI).join("%25"); } catch { return url.pathname; }
}

const visitors = new Map<string, { since: number; asked: number }>();

function visitor(event: Pick<RequestEvent, "getClientAddress">): string {
  let address = "";
  try { address = event.getClientAddress(); } catch { /* it didn't come through the tunnel that names the visitor */ }
  // One home has a whole range of the long addresses
  return /^[\da-f]+:/i.test(address) ? address.split(":").slice(0, 4).join(":") : address;
}

export function asksTooMuch(who: string, now = Date.now(), most = EACH): boolean {
  if (visitors.size > 10_000) for (const [key, v] of visitors) if (now - v.since > 60_000) visitors.delete(key);
  const v = visitors.get(who);
  if (!v || now - v.since > 60_000) { visitors.set(who, { since: now, asked: 1 }); return false; }
  return ++v.asked > most;
}

const no = (status: number, error: string, headers?: Record<string, string>) => json({ error }, { status, headers });

// The answer for what the preview doesn't do, or null when the request may go on
export function refuse(event: Pick<RequestEvent, "getClientAddress" | "request" | "url">, now = Date.now()): Response | null {
  const { searchParams } = event.url, pathname = pathOf(event.url), { method } = event.request;
  if (!pathname.startsWith("/api/")) return CLOSED_PAGES.test(pathname) ? new Response(null, { status: 303, headers: { location: "/" } }) : null;

  const route = pathname.slice(5).replace(/\/$/, "");
  const hint = method === "POST" && /^cards\/[^/]+$/.test(route) && searchParams.get("action") === "hint"; // only reads
  if (!hint && !(["GET", "HEAD"].includes(method) && OPEN.has(route))) return no(403, "This is a preview, so nothing can be saved or changed here.");
  if ([...searchParams.values()].some((v) => v.length > LONGEST)) return no(400, "That's too long to look up here. Try fewer words.");
  if (asksTooMuch(visitor(event), now)) return no(429, "That was a lot at once. Wait a minute and try again.", { "Retry-After": "60" });
  return null;
}

let answering = 0;
// Keeps a small server from being asked more than it can do
export async function inTurn(event: Pick<RequestEvent, "url">, answer: () => Response | Promise<Response>): Promise<Response> {
  if (!pathOf(event.url).startsWith("/api/")) return answer();
  if (answering >= AT_ONCE) return no(503, "Many people are using Kotobako right now. Try again in a moment.", { "Retry-After": "5" });
  answering++;
  try { return await answer(); } finally { answering--; }
}
