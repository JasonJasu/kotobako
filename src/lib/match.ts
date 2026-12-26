// The matching game: which cards make up a round, and the best time of each deck on this device.
import { shuffle } from "./shuffle";

export const PAIRS = 6;
export const FEWEST = 3; // with fewer pairs there is nothing to think about
export const PENALTY = 2; // seconds added for each wrong pair, so that guessing doesn't pay

export type Playable = { id: string; word: string; translation?: string | null; meaning?: string | null; last_quality?: number; ease_factor?: number };

export const gloss = (card: Playable) => (card.translation || card.meaning || "").split("\n")[0].trim();
const parts = (card: Playable) => gloss(card).toLowerCase().split(/[;,]/).map((p) => p.replace(/\(.*?\)/g, "").trim()).filter(Boolean);

// Cards already studied come first, the harder half before the rest, and new ones only fill up the round.
// No two cards of a round share a word or a meaning, because either would then be a right answer.
export function pickRound<T extends Playable>(cards: T[], size = PAIRS): T[] {
  const studied = cards.filter((c) => (c.last_quality ?? -1) >= 0).sort((a, b) => (a.ease_factor ?? 2.5) - (b.ease_factor ?? 2.5));
  const half = Math.max(size * 2, Math.ceil(studied.length / 2));
  const order = [studied.slice(0, half), studied.slice(half), cards.filter((c) => !studied.includes(c))].flatMap((group) => shuffle(group));
  const round: T[] = [], words = new Set<string>(), meanings = new Set<string>();
  for (const card of order) {
    if (round.length === size) break;
    const own = parts(card);
    if (!own.length || words.has(card.word) || own.some((m) => meanings.has(m))) continue;
    round.push(card);
    words.add(card.word);
    for (const m of own) meanings.add(m);
  }
  return round;
}

export const score = (milliseconds: number, wrong: number) => Math.round(milliseconds / 100) / 10 + wrong * PENALTY;

const key = (deck: string, pairs: number) => `match-best-${deck}-${pairs}`; // a round of three isn't compared with one of six
export function bestTime(deck: string, pairs: number): number | null {
  try { return Number(localStorage.getItem(key(deck, pairs))) || null; } catch { return null; }
}
export function saveBest(deck: string, pairs: number, seconds: number) {
  try { localStorage.setItem(key(deck, pairs), String(seconds)); } catch { /* private browsing */ }
}
