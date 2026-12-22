export interface SRSCard {
  interval: number;
  ease_factor: number;
  repetitions: number;
}

export function sm2(card: SRSCard, quality: number) {
  let { interval, ease_factor, repetitions } = card;
  if (quality >= 3) {
    interval = repetitions === 0 ? 1 : repetitions === 1 ? 6 : Math.round(interval * ease_factor); // prettier-ignore
    repetitions += 1;
  } else {
    repetitions = 0;
    interval = 1;
  }
  ease_factor = Math.max(1.3, ease_factor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)); // prettier-ignore
  const due_date = Math.floor(Date.now() / 1000) + interval * 86400;
  return { interval, ease_factor, repetitions, due_date };
}

// Convert difficulty string to initial SRS params
export function difficultyToSRS(difficulty: string) {
  if (difficulty === "beginner")
    return { interval: 1, ease_factor: 2.8, repetitions: 0 };
  if (difficulty === "advanced")
    return { interval: 1, ease_factor: 2.2, repetitions: 0 };
  return { interval: 1, ease_factor: 2.5, repetitions: 0 };
}

export function isStruggling(
  repetitions: number,
  last_quality: number,
  quality: number,
) {
  return quality <= 1 && last_quality <= 1 && repetitions === 0;
}
