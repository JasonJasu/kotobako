import { building } from "$app/environment";
import { json, redirect, type Handle } from "@sveltejs/kit";
import { isAllowed, isCrossSite } from "$lib/server/auth";
import { dailyBackup, getDB, initializeDB } from "$lib/server/db";
import { startVoice } from "$lib/server/voice";

if (!building) {
  await initializeDB(getDB());
  startVoice().catch((e) => console.error("[voice]", e.message)); // ready a few seconds later
  const daily = () => dailyBackup().catch((e) => console.error("[backup]", e.message));
  daily();
  setInterval(daily, 3600_000).unref(); // for when Kotoba stays open past midnight
}

export const handle: Handle = async ({ event, resolve }) => {
  if (isCrossSite(event.request)) return json({ error: "Blocked a request from another website" }, { status: 403 });
  const { pathname } = event.url;
  if (pathname !== "/login" && pathname !== "/api/login" && !(await isAllowed(event))) {
    if (pathname.startsWith("/api/")) return json({ error: "Please sign in again" }, { status: 401 });
    redirect(303, "/login");
  }
  return resolve(event);
};
