// Every request to a Kotobako with accounts passes here: it finds out who is asking, and answers with that person's data or not at all.
import { json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { dailyAccounts, firstAdmin, isFull, prepareAccounts, Refused, signedIn, withUser, type User } from "./accounts";
import { autoUpdate } from "./dictionary-updates";
import { asksTooMuch, inTurn } from "./preview";

const OUTSIDE = /^\/(login|signup|reset|api\/account\/(login|signup|reset))$/; // for people who aren't signed in
// These are about the one computer Kotobako runs on, which nobody here should see or change
const CLOSED = /^\/api\/(password|login|backup\/folder)(\/|$)/;
const ADMIN = /^\/(api\/)?admin(\/|$)/;
const EACH = 600; // requests a minute for one person

type Event = Pick<RequestEvent, "url" | "request" | "cookies" | "getClientAddress" | "locals">;
const no = (status: number, error: string) => json({ error }, { status });
const go = (location: string) => new Response(null, { status: 303, headers: { location } });

export async function answer<E extends Event>(event: E, resolve: (event: E) => Response | Promise<Response>): Promise<Response> {
  const res = await decide(event, resolve);
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "same-origin");
  // Nothing of one person may be kept for the next one at the same browser
  if (!res.headers.has("Cache-Control") || !event.url.pathname.startsWith("/api/")) res.headers.set("Cache-Control", "private, no-store");
  return res;
}

async function decide<E extends Event>(event: E, resolve: (event: E) => Response | Promise<Response>): Promise<Response> {
  const path = event.url.pathname.replace(/(.)\/$/, "$1"), { method } = event.request, isApi = path.startsWith("/api/"), reads = ["GET", "HEAD"].includes(method);
  if (path === "/api/login" && reads) return resolve(event);
  if (CLOSED.test(path)) return no(404, "Not found");
  const user = await signedIn(event);
  if (OUTSIDE.test(path)) return user && !isApi && path === "/login" ? go("/") : resolve(event);
  if (!user) return isApi ? no(401, "Please log in again") : go("/login");
  event.locals.user = user;
  if (!user.admin && (ADMIN.test(path) || (path === "/api/dictionaries" && !reads))) return isApi ? no(403, "Only an admin can do that") : go("/");
  if (isApi && asksTooMuch(`user ${user.id}`, Date.now(), EACH)) return no(429, "That was a lot at once. Wait a minute and try again.");
  if (["POST", "PUT"].includes(method) && isFull(user.id) && !/^\/api\/(account|admin|dictionaries)/.test(path)) return no(413, "Your account is full. Delete decks you don't need and empty them from the trash in Settings.");
  return inTurn(event, () => withUser(user.id, () => resolve(event)));
}

// Who is asking. The routes check it themselves too, so none is open if the gate should ever let something through.
export function member(event: { locals?: App.Locals }): User {
  if (!event.locals?.user) throw new Refused("Please log in again", 401);
  return event.locals.user;
}
export function admin(event: { locals?: App.Locals }): User {
  const user = member(event);
  if (!user.admin) throw new Refused("Only an admin can do that", 403);
  return user;
}

// What a route for accounts answers when something was refused
export async function told(work: () => Promise<unknown>): Promise<Response> {
  try { return json((await work()) ?? { ok: true }); } catch (e) {
    if (e instanceof Refused) return no(e.status, e.message);
    throw e;
  }
}

export async function startAccounts(lastRequest: () => number) {
  await prepareAccounts();
  const daily = () => dailyAccounts().catch((e) => console.error("[accounts]", e.message));
  daily();
  setInterval(daily, 3600_000).unref();
  // Whether dictionaries update by themselves is up to the first admin
  setInterval(async () => {
    try {
      const admin = await firstAdmin();
      if (admin && Date.now() - lastRequest() > 10 * 60_000) await withUser(admin, () => autoUpdate());
    } catch (e: any) { console.error("[dictionaries]", e.message); }
  }, 10 * 60_000).unref();
}
