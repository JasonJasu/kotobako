import { building } from "$app/env";
import { json, redirect } from "@sveltejs/kit";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { isAllowed, isCrossSite } from "#lib/server/auth.ts";
import { dailyBackup, getDB, initializeDB } from "#lib/server/db.ts";
import { autoUpdate } from "#lib/server/dictionary-updates.ts";
import { inTurn, pathOf, PREVIEW, refuse } from "#lib/server/preview.ts";
import { makeSampleDecks } from "#lib/server/sample-decks.ts";
import { saveSecondBackup, secondBackup } from "#lib/server/second-backup.ts";
import { answer, startAccounts } from "#lib/server/gate.ts";
import { ACCOUNTS } from "#lib/server/user.ts";
import { startVoice } from "#lib/languages/japanese/server/voice.ts";
import { startVoicevox } from "#lib/languages/japanese/server/voicevox.ts";

let lastRequest = Date.now();
const FOR_ACCOUNTS = /^\/(api\/)?(account|admin|signup|reset)(\/|$)/;

if (!building) {
  if (!ACCOUNTS) await initializeDB(getDB());
  startVoicevox().catch((e) => console.error("[voice]", e.message));
}
if (!building && ACCOUNTS) await startAccounts(() => lastRequest);
else if (!building && PREVIEW) await makeSampleDecks(); // there is nothing to back up, and dictionaries don't change by themselves
else if (!building) {
  startVoice().catch((e) => console.error("[voice]", e.message)); // ready a few seconds later
  const daily = async () => {
    await dailyBackup().catch((e) => console.error("[backup]", e.message));
    if (!(await saveSecondBackup())) console.error("[backup] second folder:", secondBackup().error);
  };
  daily();
  setInterval(daily, 3600_000).unref(); // for when Kotobako stays open past midnight
  // Adding a dictionary slows Kotobako down, so wait until nobody is using it
  setInterval(() => {
    if (Date.now() - lastRequest > 10 * 60_000) autoUpdate().catch((e) => console.error("[dictionaries]", e.message));
  }, 10 * 60_000).unref();
}

export const handle: Handle = async ({ event, resolve }) => {
  lastRequest = Date.now();
  if (isCrossSite(event.request)) return json({ error: "Blocked a request from another website" }, { status: 403 });
  if (ACCOUNTS) return answer(event, resolve);
  if (FOR_ACCOUNTS.test(pathOf(event.url))) return new Response("Not found", { status: 404 });
  if (PREVIEW) return refuse(event) ?? inTurn(event, () => resolve(event)); // no password: nobody can change anything
  const pathname = pathOf(event.url);
  if (pathname !== "/login" && pathname !== "/api/login" && !(await isAllowed(event))) {
    if (pathname.startsWith("/api/")) return json({ error: "Please sign in again" }, { status: 401 });
    redirect(303, "/login");
  }
  return resolve(event);
};

// Kotobako's own messages pass through. Anything unexpected is written to the window Kotobako runs in, and gets a readable message.
export const handleError: HandleServerError = ({ error, kind, event }) => {
  if (kind !== "unknown") return;
  console.error(`[${event.request.method} ${event.url.pathname}]`, error);
  return { message: PREVIEW || ACCOUNTS ? "Something went wrong. Try again in a moment." : "Something went wrong in Kotobako. The window it runs in shows the details." };
};
