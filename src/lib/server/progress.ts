// Numbers for the progress page. Without a deck they cover every deck that isn't in the trash.
import { AGAIN } from "#lib/srs.ts";
import { getDB } from "./db";
import { wordSteps } from "./starter";
import { IN_ALL_DECKS, dayStart, repeatedReviews } from "./study";

const HISTORY = 30, FORECAST = 14, CALENDAR = 53 * 7;
const DAY = "date(reviewed_at,'unixepoch','localtime')";
const dayName = (offset: number) => new Date(dayStart(offset) * 1000).toLocaleDateString("sv");

export async function progress(deckId: string | null) {
  const db = getDB();
  const inCards = deckId ? "c.deck_id=?" : "c.deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL)";
  const inReviews = deckId ? "r.deck_id=?" : IN_ALL_DECKS;
  const forCards = deckId ? [deckId] : [];
  const forReviews = [deckId ?? JSON.stringify(await repeatedReviews())];
  // Each query starts with the condition above, so its argument comes first
  const cards = async (sql: string, ...args: number[]) => (await db.execute({ sql, args: [...forCards, ...args] })).rows as any[];
  const reviews = async (sql: string, ...args: number[]) => (await db.execute({ sql, args: [...forReviews, ...args] })).rows as any[];

  const byDay = new Map((await reviews(
    `SELECT ${DAY} day, COUNT(*) total, SUM(quality>${AGAIN}) correct FROM reviews r WHERE ${inReviews} GROUP BY day`)).map((r) => [r.day, r]));
  const history = Array.from({ length: HISTORY }, (_, i) => {
    const day = dayName(i - HISTORY + 1);
    return { day, total: Number(byDay.get(day)?.total ?? 0), correct: Number(byDay.get(day)?.correct ?? 0) };
  });
  // Today only counts once something was reviewed, but doesn't break the streak before that
  let streak = 0;
  for (let i = byDay.has(dayName(0)) ? 0 : -1; byDay.has(dayName(i)); i--) streak++;

  const [remembered] = await reviews(
    `SELECT COUNT(*) total, SUM(quality>${AGAIN}) correct FROM reviews r WHERE ${inReviews} AND first=0 AND reviewed_at>=?`, dayStart(1 - HISTORY));
  const dues = (await cards(`SELECT due_date FROM cards c WHERE ${inCards} AND last_quality>=0 AND due_date<?`, dayStart(FORECAST))).map((r) => Number(r.due_date));
  const upcoming = Array.from({ length: FORECAST }, (_, i) => ({
    day: dayName(i),
    total: dues.filter((d) => d < dayStart(i + 1) && (i === 0 || d >= dayStart(i))).length, // overdue cards count as today
  }));
  const [counts] = await cards(`SELECT COUNT(*) total, SUM(last_quality>=0) started, SUM(repetitions>2) learned FROM cards c WHERE ${inCards}`);
  const hardest = await reviews(
    `SELECT c.id, c.word, c.reading, c.translation, m.misses FROM (
       SELECT card_id, COUNT(*) misses FROM reviews r WHERE ${inReviews} AND quality=${AGAIN} GROUP BY card_id HAVING misses>1) m
     JOIN cards c ON c.id=m.card_id ORDER BY m.misses DESC, c.ease_factor LIMIT 10`);

  // The last 7 days against the 7 before them, so a week that has just begun isn't compared with a whole one
  const week = async (from: number, to: number) => {
    const [r] = await reviews(
      `SELECT COUNT(*) reviews, SUM(first=0) asked, SUM(first=0 AND quality>${AGAIN}) correct,
         COUNT(DISTINCT CASE WHEN practice=0 AND quality>${AGAIN} AND json_extract(before,'$.repetitions')=2 THEN card_id END) learned
       FROM reviews r WHERE ${inReviews} AND reviewed_at>=? AND reviewed_at<?`, dayStart(from), dayStart(to));
    const [t] = (await db.execute({ sql: "SELECT SUM(seconds) seconds FROM activity WHERE kind='time' AND day>=? AND day<?", args: [dayName(from), dayName(to)] })).rows;
    return {
      reviews: Number(r.reviews), learned: Number(r.learned), seconds: Number(t.seconds ?? 0),
      accuracy: Number(r.asked) ? Math.round((Number(r.correct) / Number(r.asked)) * 100) : null,
    };
  };
  const recorded = (await db.execute("SELECT MIN(day) day FROM activity WHERE kind='time'")).rows[0].day;
  const before = await week(-13, -6);
  return {
    // Time is only compared when it was recorded for all of both weeks
    week: { now: await week(-6, 1), before: { ...before, seconds: recorded && String(recorded) <= dayName(-13) ? before.seconds : null } },
    calendar: [...byDay.values()].filter((r) => r.day > dayName(-CALENDAR)).map((r) => ({ day: r.day, total: Number(r.total), correct: Number(r.correct) })),
    history, streak, upcoming, hardest,
    accuracy: Number(remembered.total) ? Math.round((Number(remembered.correct) / Number(remembered.total)) * 100) : null,
    total: Number(counts.total), started: Number(counts.started ?? 0), learned: Number(counts.learned ?? 0),
  };
}

// How many words of each level are learned, in the language of a deck or in all that have cards
export async function levelProgress(deckId: string | null) {
  const db = getDB();
  const languages = (await db.execute(deckId ? { sql: "SELECT language FROM decks WHERE id=?", args: [deckId] }
    : "SELECT DISTINCT c.language FROM cards c JOIN decks d ON d.id=c.deck_id WHERE d.deleted_at IS NULL ORDER BY 1")).rows.map((r) => String(r.language));
  const all = [];
  for (const language of languages) {
    const learned = new Set((await db.execute({
      sql: `SELECT word FROM known_words WHERE language=? UNION SELECT c.word FROM cards c WHERE c.language=? AND c.repetitions>2
            AND ${deckId ? "c.deck_id=?" : "c.deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL)"}`,
      args: [language, language, ...(deckId ? [deckId] : [])],
    })).rows.map((r) => String(r.word)));
    const { about, steps } = await wordSteps(language);
    if (steps.length) all.push({ language, about, levels: steps.map(({ label, words }) => ({ label, total: words.length, learned: words.filter((w) => learned.has(w)).length })) });
  }
  return all;
}

// One day: the words answered (missed ones first), the words looked up and the time spent.
// Searches belong to a language, not a deck, and time to Kotobako as a whole.
export async function studyDay(day: string, deckId: string | null) {
  const db = getDB();
  const from = Math.floor(new Date(`${day}T00:00`).getTime() / 1000);
  const words = (await db.execute({
    sql: `SELECT COALESCE(c.word, x.word) word, COALESCE(c.reading, json_extract(x.data,'$.reading')) reading,
            COALESCE(c.translation, json_extract(x.data,'$.translation')) translation,
            COUNT(*) answers, SUM(r.quality<=${AGAIN}) misses, MAX(r.first) first
          FROM reviews r LEFT JOIN cards c ON c.id=r.card_id LEFT JOIN deleted_cards x ON x.id=r.card_id
          WHERE ${DAY}=? AND ${deckId ? "r.deck_id=?" : IN_ALL_DECKS} AND COALESCE(c.word, x.word) IS NOT NULL
          GROUP BY r.card_id ORDER BY misses DESC, MIN(r.reviewed_at)`,
    args: [day, deckId ?? JSON.stringify(await repeatedReviews(from - 3600, from + 26 * 3600))], // days can last 23 or 25 hours
  })).rows;
  const searches = (await db.execute({
    sql: `SELECT word, reading, translation FROM searches WHERE date(searched_at,'unixepoch','localtime')=?
          ${deckId ? "AND language=(SELECT language FROM decks WHERE id=?)" : ""} ORDER BY searched_at, id`,
    args: deckId ? [day, deckId] : [day],
  })).rows;
  const [{ seconds }] = (await db.execute({ sql: "SELECT COALESCE(SUM(seconds),0) seconds FROM activity WHERE kind='time' AND day=?", args: [day] })).rows;
  return { words, searches, seconds: Number(seconds) };
}
