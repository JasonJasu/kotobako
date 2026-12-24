// How hard words are, on a scale learners know. Each language picks its own in its index.ts.
export interface Levels {
  name: string; // "JLPT"
  deck?: string; // in front of a level in the name of a deck: "JLPT N5"
  list: [level: number, label: string, difficulty: "beginner" | "intermediate" | "advanced"][]; // easiest first
  about: string; // where they come from
}

const CEFR: Levels["list"] = [[1, "A1", "beginner"], [2, "A2", "beginner"], [3, "B1", "intermediate"], [4, "B2", "intermediate"], [5, "C1", "advanced"], [6, "C2", "advanced"]];
export const cefr = (language: string, last: string, about: string): Levels =>
  ({ name: "CEFR", deck: language, list: CEFR.slice(0, CEFR.findIndex(([, label]) => label === last) + 1), about });

export const cefrLevel = (label: string) => CEFR.find(([, l]) => l === label.trim().toUpperCase())?.[0];

// The cells of one line of a table: word,"a, b",3
export function cells(line: string, separator = ","): string[] {
  const out = [""];
  let quoted = false;
  for (const c of line.replace(/\r$/, "")) {
    if (c === '"') quoted = !quoted;
    else if (c === separator && !quoted) out.push("");
    else out[out.length - 1] += c;
  }
  return out;
}
