// In the public preview, and for visitors where people have accounts, answers and settings stay in this browser tab, and are gone once it is closed: the server saves nothing.
import { AGAIN, RELEARN_MINUTES, schedule, type Quality } from "./srs";

export const preview = { on: false, as: "" }; // as: "visitor" or "member" where people have accounts
// Tells the server whom this page was opened for, in case someone signed in or out in another tab since
export const openedFor = (): Record<string, string> => (preview.as ? { "X-Kotobako-As": preview.as } : {});
export const SOURCE = "https://github.com/JasonJasu/kotobako";

type Ask = (path: string, method?: string, body?: unknown) => Promise<any>;
const decks = new Map<string, any[]>(); // the cards of each sample deck, as the server gives them
const now = new Map<string, any>(); // what changed about a card, by its id
const answers: { id: string; deck: string; quality: Quality; before: any }[] = [];
let settings: object = {};

const seconds = () => Math.floor(Date.now() / 1000);
const current = (card: any) => ({ ...card, ...now.get(card.id) });

async function cardsOf(deck: string, mode: string | null, ask: Ask): Promise<any[]> {
  const cards = await ask(`/api/cards?deck_id=${deck}&queue=due&limit=200${mode ? `&mode=${mode}` : ""}`);
  decks.set(deck, cards);
  return cards.map(current);
}

function queue(cards: any[], practice: boolean) {
  const answered = cards.filter((c) => now.has(c.id));
  if (practice) return answered.sort((a, b) => a.ease_factor - b.ease_factor);
  const missed = answered.filter((c) => c.learning), ready = missed.filter((c) => c.due_date <= seconds());
  const next = [...ready, ...cards.filter((c) => !now.has(c.id))];
  return next.length ? next : missed; // nothing else to do: don't make the visitor wait for missed cards
}

function answer(id: string, quality: Quality, practice: boolean) {
  const card = [...decks.values()].flat().find((c) => c.id === id);
  if (!card) throw new Error("Card not found");
  answers.push({ id, deck: card.deck_id, quality, before: now.get(id) });
  if (!practice) {
    const next = schedule(current(card), quality);
    now.set(id, { ...next, last_quality: quality, due_date: seconds() + (next.learning ? RELEARN_MINUTES * 60 : next.interval * 86400) });
  }
  return { struggling: quality === AGAIN && answers.filter((a) => a.id === id && a.quality === AGAIN).length > 1 };
}

function undo(deck: string) {
  const at = answers.findLastIndex((a) => a.deck === deck);
  if (at < 0) throw new Error("Nothing to undo");
  const [{ id, before }] = answers.splice(at, 1);
  if (before) now.set(id, before); else now.delete(id);
  return { card: current(decks.get(deck)!.find((c) => c.id === id)) };
}

async function stats(deck: string, ask: Ask) {
  const cards = decks.get(deck)?.map(current) ?? await cardsOf(deck, null, ask), answered = cards.filter((c) => now.has(c.id));
  return {
    total: cards.length, due: queue(cards, false).length, minutes: null, newWaiting: 0, learned: cards.filter((c) => c.repetitions > 2).length,
    studied: answered.length, reviewedToday: answered.length, goalDone: new Set(answers.map((a) => a.id)).size,
  };
}

// The answer to a request that the server would otherwise save something for, or null to ask the server
export function answerHere(path: string, method: string, body: any, ask: Ask): Promise<any> | null {
  const url = new URL(path, "http://here"), deck = url.searchParams.get("deck_id") ?? "", mode = url.searchParams.get("mode");
  const [, id] = url.pathname.match(/^\/api\/cards\/([^/]+)$/) ?? [];
  switch (`${method} ${url.pathname}`) {
    case "GET /api/cards": {
      const ids = url.searchParams.get("ids")?.split(",");
      if (!ids) return cardsOf(deck, mode, ask).then((cards) => queue(cards, url.searchParams.get("queue") === "practice"));
      const own = [...decks].find(([, cards]) => cards.some((c) => c.id === ids[0]))?.[0];
      return own ? cardsOf(own, mode, ask).then((cards) => cards.filter((c) => ids.includes(c.id))) : Promise.resolve([]);
    }
    case "GET /api/stats": return stats(deck, ask);
    case "GET /api/settings": return ask(path).then((s) => ({ ...s, ...settings }));
    case "PATCH /api/settings": settings = { ...settings, ...body }; return ask(path).then((s) => ({ ...s, ...settings }));
    case "POST /api/undo": return Promise.resolve().then(() => undo(body.deck_id));
  }
  if (id && method === "POST" && url.searchParams.get("action") === "review") return Promise.resolve().then(() => answer(id, body.quality, body.practice === true));
  return null;
}
