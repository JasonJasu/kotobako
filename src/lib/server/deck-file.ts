// One deck as a file: its cards, their schedule and their review history.
// Opening one always makes a new deck, so it can't change the decks already there.
import { randomUUID } from "node:crypto";
import { isBackup, isDeckFile } from "#lib/file-kinds.ts";
import { LANGUAGES } from "#lib/languages/index.ts";
import { getDB, insertAll } from "./db";
import { MOST_ROWS } from "./pace";

const FORMAT = 1;
const TEXT = ["reading", "meaning", "translation", "difficulty_hint", "frequency_hint", "word_class", "notes"];
const SCHEDULE = ["interval", "ease_factor", "repetitions", "due_date", "last_quality", "learning"];
const CARD = ["word", ...TEXT, "examples", "words", "is_discovery", "created_at", ...SCHEDULE];
const REVIEW = ["reviewed_at", "quality", "first", "practice", "before"];

export async function exportDeck(id: string) {
  const db = getDB();
  const deck = (await db.execute({ sql: "SELECT name, language FROM decks WHERE id=?", args: [id] })).rows[0];
  if (!deck) return null;
  const cards = (await db.execute({ sql: "SELECT * FROM cards WHERE deck_id=? ORDER BY created_at, rowid", args: [id] })).rows as any[];
  const reviews = (await db.execute({
    sql: "SELECT r.* FROM reviews r JOIN cards c ON c.id=r.card_id WHERE c.deck_id=? ORDER BY r.reviewed_at, r.rowid", args: [id],
  })).rows as any[];
  const pick = (row: any, keys: string[]) => Object.fromEntries(keys.map((k) => [k, row[k]]));
  const history = Map.groupBy(reviews, (r) => r.card_id);
  return {
    app: "kotobako-deck", format: FORMAT, created: new Date().toISOString(), name: String(deck.name), language: String(deck.language),
    cards: cards.map((c) => ({
      ...pick(c, CARD), examples: JSON.parse(c.examples || "[]"), words: JSON.parse(c.words || "[]"),
      reviews: (history.get(c.id) ?? []).map((r) => ({ ...pick(r, REVIEW), before: JSON.parse(r.before) })),
    })),
  };
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isTexts = (v: unknown) => Array.isArray(v) && v.every((t) => typeof t === "string");
const hasSchedule = (s: any) => !!s && SCHEDULE.every((k) => isNumber(s[k])) && s.interval >= 0 && s.ease_factor > 0;
const validCard = (c: any) => typeof c?.word === "string" && !!c.word.trim() && TEXT.every((k) => c[k] == null || typeof c[k] === "string")
  && isTexts(c.examples) && isTexts(c.words) && isNumber(c.created_at) && hasSchedule(c)
  && Array.isArray(c.reviews) && c.reviews.every((r: any) => isNumber(r?.reviewed_at) && isNumber(r.quality) && hasSchedule(r.before));

// Checks the whole file before writing anything
export async function importDeck(data: any, progress: boolean) {
  if (isBackup(data)) throw new Error("This is a backup of everything. Open it with Settings → Restore a backup.");
  if (!isDeckFile(data) || !Array.isArray(data.cards) || typeof data.name !== "string" || !data.name.trim()) throw new Error("This isn't a Kotobako deck file");
  if (data.format > FORMAT) throw new Error("This deck was saved by a newer version of Kotobako");
  if (!LANGUAGES.includes(data.language)) throw new Error("Kotobako doesn't know this deck's language");
  const bad = data.cards.findIndex((c: any) => !validCard(c));
  if (bad >= 0) throw new Error(`Card ${bad + 1} in this file is damaged, so nothing was added`);
  if (data.cards.reduce((n: number, c: any) => n + 1 + c.reviews.length, 0) > MOST_ROWS) throw new Error("This deck is too large to open here");

  const db = getDB();
  const taken = new Set((await db.execute("SELECT name FROM decks WHERE deleted_at IS NULL")).rows.map((d) => d.name));
  let name = data.name.trim();
  for (let n = 2; taken.has(name); n++) name = `${data.name.trim()} (${n})`;

  const id = randomUUID();
  const cards: Record<string, any>[] = [], reviews: Record<string, any>[] = [];
  for (const c of data.cards) {
    const card: Record<string, any> = {
      id: randomUUID(), deck_id: id, language: data.language, word: c.word, created_at: c.created_at,
      examples: JSON.stringify(c.examples), words: JSON.stringify(c.words), is_discovery: c.is_discovery ? 1 : 0,
    };
    for (const k of TEXT) if (c[k] != null) card[k] = c[k];
    if (progress) for (const k of SCHEDULE) card[k] = c[k]; // otherwise the database starts it as a new card
    cards.push(card);
    if (progress) for (const r of c.reviews) {
      reviews.push({
        id: randomUUID(), card_id: card.id, deck_id: id, reviewed_at: r.reviewed_at, quality: r.quality, first: r.first ? 1 : 0, practice: r.practice ? 1 : 0,
        before: JSON.stringify(Object.fromEntries(SCHEDULE.map((k) => [k, r.before[k]]))),
      });
    }
  }
  await db.batch([...insertAll("decks", [{ id, name, language: data.language }]), ...insertAll("cards", cards), ...insertAll("reviews", reviews)], "write");
  return { id, name, cards: data.cards.length };
}
