import { preview } from "./preview";

// Sends what was done to the activity record. Nothing is kept while recording is off in Settings.
type Event = { kind: "time" | "listen" | "kanji" | "missed"; detail: string; language?: string; seconds?: number };

export function record(...events: Event[]) {
  if (preview.on) return;
  // keepalive lets it finish while the page is closing
  fetch("/api/activity", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events }) }).catch(() => {});
}

const IDLE = 60_000; // no longer counted after a minute without touching anything
const TICK = 1000;
const ASLEEP = 15_000; // a gap this long means the computer slept

// Counts the time spent on each page while it is being used. `page` names the page, or is null for ones not counted.
export function trackTime(page: () => string | null): () => void {
  let used = Date.now(), last = Date.now(), counted = 0;
  let name = page();
  const flush = () => {
    const seconds = Math.round(counted / 1000);
    counted = 0;
    if (name && seconds > 0) record({ kind: "time", detail: name, seconds });
  };
  const tick = () => {
    const now = Date.now();
    if (name && !document.hidden && now - used < IDLE && now - last < ASLEEP) counted += now - last;
    last = now;
    if (page() !== name) { flush(); name = page(); }
    else if (counted >= 60_000) flush();
  };
  const touch = () => { used = Date.now(); };
  const leave = () => { if (document.hidden) flush(); else { used = last = Date.now(); } };
  const inputs = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"];
  for (const type of inputs) addEventListener(type, touch, { passive: true });
  document.addEventListener("visibilitychange", leave);
  addEventListener("pagehide", flush);
  const timer = setInterval(tick, TICK);
  return () => {
    clearInterval(timer);
    for (const type of inputs) removeEventListener(type, touch);
    document.removeEventListener("visibilitychange", leave);
    removeEventListener("pagehide", flush);
    flush();
  };
}
