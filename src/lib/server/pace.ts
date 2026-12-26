// Long work, such as adding a list of words, shares one computer with everyone else who uses it.
import { ACCOUNTS } from "./user";

// How much one request may bring when strangers can ask. On one's own computer there is no limit.
export const MOST_WORDS = ACCOUNTS ? 5000 : Infinity;
export const MOST_CARDS = ACCOUNTS ? 20_000 : Infinity; // in an Anki file
export const MOST_ROWS = ACCOUNTS ? 200_000 : Infinity; // in a backup or a deck file: cards, answers and so on
export const tooMany = (what: string, count: number, most: number) =>
  `That's ${count.toLocaleString("en")} ${what}. The limit is ${most.toLocaleString("en")} at once, so split it into parts.`;

// Lets other requests through. Waiting for the database doesn't, because it answers without a pause.
export const breathe = () => new Promise<void>((r) => setImmediate(r));
