// Every request to a Kotobako with accounts passes here: it finds out who is asking, and answers with that person's data.
// Anyone else gets the sample decks, or nothing where visitors aren't let in.
import { json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { dailyAccounts, firstAdmin, forget, isFull, prepareAccounts, Refused, signedIn, wasSignedIn, withUser, type User } from "./accounts";
import { openSamples } from "./db";
import { installedLanguages } from "./dictionaries";
import { autoUpdate } from "./dictionary-updates";
import { asksTooMuch, inTurn, pathOf, refuse } from "./preview";
import { makeSampleDecks } from "./sample-decks";
import { atMost, readAll, whenRead } from "./turns";
import { asUser, VISITOR, VISITORS } from "./user";

const OUTSIDE = /^\/(login|signup|reset|api\/account\/(login|signup|reset))$/; // for people who aren't signed in
// These are about the one computer Kotobako runs on, which nobody here should see or change
const CLOSED = /^\/api\/(password|login|backup\/folder)(\/|$)/;
const ADMIN = /^\/(api\/)?admin(\/|$)/;
const OWN = /^\/(decks|progress|settings|account|admin)(\/|$)/; // pages that are about one's own things
const EACH = 600; // requests a minute for one person
const AT_ONCE = 12; // requests of one person being answered
const VISITORS_AT_ONCE = 15; // of all visitors together, so they leave room for people with an account
const LONG_AT_ONCE = 3; // of the long ones, for everyone together
// These work through a whole file or list, so each person gets one at a time
const isLong = (path: string, method: string) => (["GET", "HEAD"].includes(method) ? /^\/api\/(backup|decks\/file)$/ : /^\/api\/(backup(\/auto)?|decks\/file|anki|article|import|starter)$/).test(path);
const FILES = /^\/api\/(backup|decks\/file|anki)$/; // these may be as large as BODY_SIZE_LIMIT allows
const MOST = 2 * 2 ** 20, MOST_OUTSIDE = 10_000; // bytes sent with any other request, and by someone who isn't signed in

type Event = Pick<RequestEvent, "url" | "request" | "cookies" | "getClientAddress" | "locals">;
const no = (status: number, error: string) => json({ error }, { status });
const go = (location: string) => new Response(null, { status: 303, headers: { location } });

export async function answer<E extends Event>(event: E, resolve: (event: E) => Response | Promise<Response>): Promise<Response> {
  const res = await decide(event, resolve);
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "same-origin");
  // Nothing of one person may be kept for the next one at the same browser
  if (!res.headers.has("Cache-Control") || !pathOf(event.url).startsWith("/api/")) res.headers.set("Cache-Control", "private, no-store");
  return res;
}

async function decide<E extends Event>(event: E, resolve: (event: E) => Response | Promise<Response>): Promise<Response> {
  const path = pathOf(event.url).replace(/(.)\/$/, "$1"), { method } = event.request, isApi = path.startsWith("/api/"), reads = ["GET", "HEAD"].includes(method);
  if (path === "/api/login" && reads) return resolve(event);
  if (CLOSED.test(path)) return no(404, "Not found");
  // A page says whom it was opened for. One that was left open while someone signed in or out elsewhere never mixes the two.
  const as = event.request.headers.get("x-kotobako-as");
  const user = VISITORS && as === "visitor" && isApi ? null : await signedIn(event);
  if (OUTSIDE.test(path)) {
    if (user && !isApi && path === "/login") return go("/");
    if (!user && VISITORS) event.locals.visitor = true;
    return (reads ? null : await readAll(event, MOST_OUTSIDE)) ?? resolve(event);
  }
  if (!user) {
    if (VISITORS && !(isApi && as !== "visitor" && (as === "member" || wasSignedIn(event)))) return visit(event, path, isApi, resolve);
    return isApi ? no(401, "Please log in again") : go("/login");
  }
  event.locals.user = user;
  if (!user.admin && (ADMIN.test(path) || (path === "/api/dictionaries" && !reads))) return isApi ? no(403, "Only an admin can do that") : go("/");
  if (isApi && asksTooMuch(`user ${user.id}`, Date.now(), EACH)) return no(429, "That was a lot at once. Wait a minute and try again.");
  if (!isApi) return withUser(user.id, () => resolve(event));

  const adds = ["POST", "PUT"].includes(method) ? !/^\/api\/(account|admin|dictionaries)/.test(path) : method === "PATCH" && /^\/api\/(cards|decks)/.test(path);
  const busy = () => no(429, "Kotobako is still working on what you asked before. Try again in a moment.");
  const long = isLong(path, method);
  const done = atMost(`user ${user.id}`, AT_ONCE), doneLong = long ? atMost(`long ${user.id}`, 1) : () => {};
  let sending = false;
  try {
    if (!done || !doneLong) return busy();
    // Read before it takes one of the turns everybody shares, so sending slowly only holds up oneself
    if (!reads) {
      const refused = await readAll(event, FILES.test(path) ? Infinity : MOST);
      if (refused) return refused;
      if (!(await signedIn(event))) return no(401, "Please log in again"); // signed out, turned off or deleted meanwhile
    }
    if (adds && (await isFull(user.id))) return no(413, "Your account is full. Delete decks you don't need and empty them from the trash in Settings.");
    const turn = long ? atMost("long", LONG_AT_ONCE) : () => {};
    if (!turn) return no(503, "Many people are using Kotobako right now. Try again in a moment.");
    try {
      const res = await inTurn(event, () => withUser(user.id, () => resolve(event)));
      if (!long) return res;
      sending = true;
      return whenRead(res, doneLong);
    } finally { turn(); }
  } finally {
    done?.();
    if (!sending) doneLong?.();
  }
}

// Someone without an account: as in the preview, only reading is answered, and only from the sample decks
async function visit<E extends Event>(event: E, path: string, isApi: boolean, resolve: (event: E) => Response | Promise<Response>): Promise<Response> {
  event.locals.visitor = true;
  const work = () => asUser(VISITOR, async () => resolve(event));
  if (!isApi) {
    if (OWN.test(path)) return go("/login");
    if (wasSignedIn(event)) forget(event); // it has ended
    return work();
  }
  const refused = refuse(event, Date.now(), "Log in to do that") ?? (["GET", "HEAD"].includes(event.request.method) ? null : await readAll(event, MOST_OUTSIDE));
  if (refused) return refused;
  const done = atMost("visitors", VISITORS_AT_ONCE);
  if (!done) return no(503, "Many people are looking around right now. Try again in a moment.");
  try { return await inTurn(event, work); } finally { done(); }
}

// The sample decks follow the installed dictionaries
let sampled: string | null = null;
export async function updateSamples() {
  const installed = (await installedLanguages()).join();
  if (installed === sampled) return;
  await asUser(VISITOR, makeSampleDecks);
  sampled = installed;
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
  if (VISITORS) {
    await openSamples();
    await updateSamples();
    setInterval(() => updateSamples().catch((e) => console.error("[samples]", e.message)), 60_000).unref();
  }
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
