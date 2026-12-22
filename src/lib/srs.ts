// SM-2 scheduling, shared by the server and the button labels so they always agree.
export const AGAIN = 1, HARD = 3, GOOD = 4, EASY = 5;
export type Quality = typeof AGAIN | typeof HARD | typeof GOOD | typeof EASY;

export const RELEARN_MINUTES = 10;

export interface Schedule {
  interval: number; // days
  ease_factor: number;
  repetitions: number;
  learning: number; // 1 = missed, comes back in the same session
}

export function schedule(card: Schedule, quality: Quality): Schedule {
  const { interval, ease_factor: ease, repetitions, learning } = card;
  if (quality === AGAIN) {
    // Missing the same card several times in one session only counts against it once
    const drop = learning || repetitions === 0 ? 0 : 0.2;
    return { interval: 1, ease_factor: Math.max(1.3, ease - drop), repetitions: 0, learning: 1 };
  }
  let next: number;
  if (repetitions === 0) next = quality === EASY ? 3 : 1;
  else if (repetitions === 1) next = quality === EASY ? 8 : quality === HARD ? 3 : 6;
  else {
    const factor = quality === HARD ? 1.2 : quality === EASY ? ease * 1.3 : ease;
    next = Math.max(interval + 1, Math.round(interval * factor));
  }
  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  return { interval: next, ease_factor: Math.max(1.3, ease + delta), repetitions: repetitions + 1, learning: 0 };
}

export function intervalLabel(card: Schedule, quality: Quality): string {
  return quality === AGAIN ? `${RELEARN_MINUTES}m` : formatDays(schedule(card, quality).interval);
}

export function formatDays(days: number): string {
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.round(days / 7)}w`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

export function startingEase(difficulty: string): number {
  return difficulty === "beginner" ? 2.8 : difficulty === "advanced" ? 2.2 : 2.5;
}
