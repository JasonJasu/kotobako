// Working out how a word typed in Latin letters may be spelled in another alphabet. The pages use this too, to check answers.
export type Option = [text: string, cost: number]; // the higher the cost, the less likely it is meant

// The likeliest combinations of one option of each part
export function combine(parts: Option[][], most = 3000): Option[] {
  let all: Option[] = [["", 0]];
  for (const options of parts) {
    all = all.flatMap(([text, cost]) => options.map(([more, extra]): Option => [text + more, cost + extra]));
    if (all.length > most) all = all.sort((a, b) => a[1] - b[1]).slice(0, most);
  }
  const best = new Map<string, number>();
  for (const [text, cost] of all) if (!(best.get(text)! <= cost)) best.set(text, cost);
  return [...best].sort((a, b) => a[1] - b[1]);
}
