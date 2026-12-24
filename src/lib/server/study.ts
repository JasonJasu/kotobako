// What to study now, recording reviews, and undoing them.
import { toHiragana } from "#lib/languages/japanese/romaji.ts";
import { randomUUID } from "node:crypto";
import { AGAIN, RELEARN_MINUTES, schedule, type Quality } from "#lib/srs.ts";
import { language } from "#lib/languages/index.ts";
import { getDB } from "./db";
import { getDictDB } from "./dict-db";
import { getSettings, readValue, writeValue } from "./settings";

const now = () => Math.floor(Date.now() / 1000);

// Midnight, `days` from today, in the computer's time zone
export function dayStart(days = 0): number {
  const d = new Date();
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime() / 1000);
}
const today = () => new Date().toLocaleDateString("sv");

// The deck's card for a word. 辛い read からい and 辛い read つらい are two cards; without a reading, any card for the word counts.
export async function findCard(deckId: string, word: string, reading?: string | null) {
  const { rows } = await getDB().execute({ sql: "SELECT * FROM cards WHERE deck_id=? AND word=?", args: [deckId, word] });
  return rows.find((r) => !reading || !r.reading || toHiragana(String(r.reading)) === toHiragana(reading)) ?? null;
}

// Whether importing a dictionary word would repeat a card. Where words have readings, another reading is another word,
// unless both belong to the same entry: 日本 is にほん and にっぽん.
export async function hasCard(deckId: string, d: { word: string; language: string; reading: string | null; entry_id?: number }): Promise<boolean> {
  const { rows } = await getDB().execute({ sql: "SELECT reading FROM cards WHERE deck_id=? AND word=?", args: [deckId, d.word] });
  if (!rows.length || !language(d.language).readings || !d.reading) return rows.length > 0;
  const alike = await (await getDictDB()).execute({ sql: "SELECT reading FROM readings WHERE word=? AND entry_id=?", args: [d.word, d.entry_id ?? 0] });
  const same = new Set([d.reading, ...alike.rows.map((r) => String(r.reading))].map(toHiragana));
  return rows.some((r) => !r.reading || same.has(toHiragana(String(r.reading))));
}

// A deck opened from a file repeats the reviews of its original. This lists those repeats (the same answer to the same word
// at the same moment, in another deck), so numbers for all decks together count them once, for the deck that had them first.
export async function repeatedReviews(since = 0, until = Number.MAX_SAFE_INTEGER): Promise<number[]> {
  const db = getDB();
  const live = "(SELECT id FROM decks WHERE deleted_at IS NULL)";
  const { rows } = await db.execute({
    sql: `SELECT rowid id, card_id, reviewed_at, quality, practice FROM reviews WHERE deck_id IN ${live} AND reviewed_at IN (
            SELECT reviewed_at FROM reviews WHERE deck_id IN ${live} AND reviewed_at>=? AND reviewed_at<?
            GROUP BY reviewed_at HAVING MIN(deck_id)<MAX(deck_id)) ORDER BY rowid`,
    args: [since, until],
  });
  if (!rows.length) return [];
  // Read apart from the reviews, which is much faster than joining them
  const words = new Map((await db.execute(`SELECT id, word, reading FROM cards WHERE deck_id IN ${live}
    UNION ALL SELECT id, word, json_extract(data,'$.reading') FROM deleted_cards`)).rows.map((c) => [c.id, `${c.word} ${c.reading}`]));
  const seen = new Set<string>();
  return rows.flatMap((r) => {
    const key = `${r.reviewed_at} ${r.quality} ${r.practice} ${words.get(r.card_id) ?? r.card_id}`;
    if (seen.has(key)) return [Number(r.id)];
    seen.add(key);
    return [];
  });
}
// Goes with `args: [JSON.stringify(await repeatedReviews())]`
export const IN_ALL_DECKS = "r.deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL) AND r.rowid NOT IN (SELECT value FROM json_each(?))";

export function parseCard(row: any) {
  return { ...row, examples: JSON.parse(row.examples || "[]"), words: JSON.parse(row.words || "[]") };
}

const NEW = "last_quality<0";

async function newCardsLeft(deckId: string): Promise<number> {
  const started = (await getDB().execute({
    sql: "SELECT COUNT(*) n FROM reviews WHERE deck_id=? AND first=1 AND reviewed_at>=?",
    args: [deckId, dayStart()],
  })).rows[0].n;
  const extra = await readValue(`extra_new:${deckId}`);
  const allowance = (await getSettings()).new_per_day + (extra?.date === today() ? extra.count : 0);
  return Math.max(0, allowance - Number(started));
}

export async function allowMoreNew(deckId: string, count: number) {
  const extra = await readValue(`extra_new:${deckId}`);
  await writeValue(`extra_new:${deckId}`, { date: today(), count: count + (extra?.date === today() ? extra.count : 0) });
}

export async function studyQueue(deckId: string, limit: number) {
  const db = getDB();
  const due = (await db.execute({
    sql: `SELECT * FROM cards WHERE deck_id=? AND NOT ${NEW} AND due_date<=? ORDER BY learning DESC, due_date LIMIT ?`,
    args: [deckId, now(), limit],
  })).rows;
  const fresh = (await db.execute({
    sql: `SELECT * FROM cards WHERE deck_id=? AND ${NEW} ORDER BY is_discovery DESC, created_at, rowid LIMIT ?`,
    args: [deckId, Math.min(limit, await newCardsLeft(deckId))],
  })).rows;
  let rows = [...due, ...fresh].slice(0, limit);
  if (!rows.length) {
    // Nothing else to do: don't make the user wait for missed cards
    rows = (await db.execute({
      sql: "SELECT * FROM cards WHERE deck_id=? AND learning=1 AND due_date<=? ORDER BY due_date LIMIT ?",
      args: [deckId, now() + RELEARN_MINUTES * 120, limit],
    })).rows;
  }
  return rows.map(parseCard);
}

// Cards studied before, weakest first. Reviewing these never changes the schedule.
export async function practiceQueue(deckId: string, limit: number) {
  const { rows } = await getDB().execute({
    sql: `SELECT c.*, (SELECT COUNT(*) FROM reviews r WHERE r.card_id=c.id AND r.quality=${AGAIN}) misses,
            (SELECT MAX(reviewed_at) FROM reviews r WHERE r.card_id=c.id AND r.practice=1) practiced
          FROM cards c WHERE deck_id=? AND NOT ${NEW}
          ORDER BY practiced IS NOT NULL, practiced, misses DESC, ease_factor LIMIT ?`,
    args: [deckId, limit],
  });
  return rows.map(parseCard);
}

const PACE_DAYS = 30, PACE_CARDS = 20;

// Seconds a card takes in a day, repeats included, over the last month; null until enough was recorded.
// Only answers with a mode count: those were given while study time was being recorded.
export async function secondsPerCard(): Promise<number | null> {
  const [{ cards, seconds }] = (await getDB().execute({
    sql: `WITH days AS (
            SELECT date(reviewed_at,'unixepoch','localtime') day, COUNT(DISTINCT card_id) cards FROM reviews
            WHERE mode IS NOT NULL AND reviewed_at>=? GROUP BY day)
          SELECT SUM(d.cards) cards, SUM(a.seconds) seconds FROM days d JOIN activity a ON a.day=d.day AND a.kind='time' AND a.detail='study'`,
    args: [dayStart(-PACE_DAYS)],
  })).rows;
  return Number(cards) >= PACE_CARDS ? Number(seconds) / Number(cards) : null;
}

export async function studyStats(deckId: string) {
  const n = async (where: string, ...args: (string | number)[]) =>
    Number((await getDB().execute({ sql: `SELECT COUNT(*) n FROM cards WHERE deck_id=? AND ${where}`, args: [deckId, ...args] })).rows[0].n);
  const reviewed = await getDB().execute({
    sql: "SELECT COUNT(DISTINCT card_id) n FROM reviews WHERE deck_id=? AND reviewed_at>=?",
    args: [deckId, dayStart()],
  });
  const everywhere = await getDB().execute({
    sql: `SELECT COUNT(DISTINCT card_id) n FROM reviews r WHERE ${IN_ALL_DECKS} AND reviewed_at>=?`,
    args: [JSON.stringify(await repeatedReviews(dayStart())), dayStart()],
  });
  const waiting = await n(NEW);
  const fresh = Math.min(waiting, await newCardsLeft(deckId));
  const due = (await n(`NOT ${NEW} AND (due_date<=? OR learning=1 AND due_date<=?)`, now(), now() + RELEARN_MINUTES * 120)) + fresh;
  const pace = await secondsPerCard();
  return {
    total: await n("1"),
    due,
    minutes: pace === null || !due ? null : Math.max(1, Math.round((due * pace) / 60)), // to study what is due
    newWaiting: waiting - fresh, // held back by the daily limit
    learned: await n("repetitions>2"),
    studied: await n(`NOT ${NEW}`),
    reviewedToday: Number(reviewed.rows[0].n),
    goalDone: Number(everywhere.rows[0].n), // counts towards the daily goal
  };
}

const SNAPSHOT = ["interval", "ease_factor", "repetitions", "due_date", "last_quality", "learning"] as const;

export async function reviewCard(cardId: string, quality: Quality, practice: boolean, mode: string | null = null) {
  const db = getDB();
  const card = (await db.execute({ sql: "SELECT * FROM cards WHERE id=?", args: [cardId] })).rows[0] as any;
  if (!card) return null;
  const before = JSON.stringify(Object.fromEntries(SNAPSHOT.map((k) => [k, card[k]])));
  const statements = [{
    sql: "INSERT INTO reviews (id, card_id, deck_id, reviewed_at, quality, first, practice, before, mode) VALUES (?,?,?,?,?,?,?,?,?)",
    args: [randomUUID(), cardId, card.deck_id, now(), quality, !practice && card.last_quality < 0 ? 1 : 0, practice ? 1 : 0, before, (await getSettings()).record_activity ? mode : null],
  }];
  if (!practice) {
    const next = schedule(card, quality);
    const due = next.learning ? now() + RELEARN_MINUTES * 60 : dayStart(next.interval);
    statements.push({
      sql: "UPDATE cards SET interval=?, ease_factor=?, repetitions=?, learning=?, due_date=?, last_quality=? WHERE id=?",
      args: [next.interval, next.ease_factor, next.repetitions, next.learning, due, quality, cardId],
    });
  }
  await db.batch(statements, "write");
  const misses = Number((await db.execute({
    sql: `SELECT COUNT(*) n FROM reviews WHERE card_id=? AND quality=${AGAIN}`, args: [cardId],
  })).rows[0].n);
  return { struggling: quality === AGAIN && misses >= 2 };
}

// Takes back the latest review in the deck and returns that card
export async function undoReview(deckId: string) {
  const db = getDB();
  const review = (await db.execute({
    sql: `SELECT r.* FROM reviews r JOIN cards c ON c.id=r.card_id WHERE r.deck_id=? AND r.reviewed_at>=?
          ORDER BY r.reviewed_at DESC, r.rowid DESC LIMIT 1`,
    args: [deckId, dayStart()],
  })).rows[0] as any;
  if (!review) return null;
  const before = JSON.parse(review.before);
  await db.batch([
    {
      sql: `UPDATE cards SET ${SNAPSHOT.map((k) => `${k}=?`).join(", ")} WHERE id=?`,
      args: [...SNAPSHOT.map((k) => before[k]), review.card_id],
    },
    { sql: "DELETE FROM reviews WHERE id=?", args: [review.id] },
  ], "write");
  const card = (await db.execute({ sql: "SELECT * FROM cards WHERE id=?", args: [review.card_id] })).rows[0];
  return { card: parseCard(card), practice: !!review.practice };
}
