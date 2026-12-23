// Numbers for the progress page. Without a deck they cover every deck that isn't in the trash.
import { AGAIN } from "$lib/srs";
import { getDB } from "./db";
import { getDictDB } from "./dictionaries";
import { ALL_REVIEWS, dayStart } from "./study";

const HISTORY = 30, FORECAST = 14, CALENDAR = 53 * 7;
const DAY = "date(reviewed_at,'unixepoch','localtime')";
const dayName = (offset: number) => new Date(dayStart(offset) * 1000).toLocaleDateString("sv");

export async function progress(deckId: string | null) {
  const db = getDB();
  const scope = (alias: string) => (deckId ? `${alias}.deck_id=?` : `${alias}.deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL)`);
  const reviews = deckId ? "reviews" : ALL_REVIEWS;
  const args = deckId ? [deckId] : [];
  const all = async (sql: string, extra: (string | number)[] = []) => (await db.execute({ sql, args: [...args, ...extra] })).rows as any[];

  const byDay = new Map((await all(
    `SELECT ${DAY} day, COUNT(*) total, SUM(quality>${AGAIN}) correct FROM ${reviews} r WHERE ${scope("r")} GROUP BY day`)).map((r) => [r.day, r]));
  const history = Array.from({ length: HISTORY }, (_, i) => {
    const day = dayName(i - HISTORY + 1);
    return { day, total: Number(byDay.get(day)?.total ?? 0), correct: Number(byDay.get(day)?.correct ?? 0) };
  });
  // Today only counts once something was reviewed, but doesn't break the streak before that
  let streak = 0;
  for (let i = byDay.has(dayName(0)) ? 0 : -1; byDay.has(dayName(i)); i--) streak++;

  const [remembered] = await all(
    `SELECT COUNT(*) total, SUM(quality>${AGAIN}) correct FROM ${reviews} r WHERE ${scope("r")} AND first=0 AND reviewed_at>=?`, [dayStart(1 - HISTORY)]);
  const dues = (await all(`SELECT due_date FROM cards c WHERE ${scope("c")} AND last_quality>=0 AND due_date<?`, [dayStart(FORECAST)])).map((r) => Number(r.due_date));
  const upcoming = Array.from({ length: FORECAST }, (_, i) => ({
    day: dayName(i),
    total: dues.filter((d) => d < dayStart(i + 1) && (i === 0 || d >= dayStart(i))).length, // overdue cards count as today
  }));
  const [counts] = await all(`SELECT COUNT(*) total, SUM(last_quality>=0) started, SUM(repetitions>2) learned FROM cards c WHERE ${scope("c")}`);
  const hardest = await all(
    `SELECT c.id, c.word, c.reading, c.translation, COUNT(*) misses FROM ${reviews} r JOIN cards c ON c.id=r.card_id
     WHERE ${scope("c")} AND r.quality=${AGAIN} GROUP BY c.id HAVING misses>1 ORDER BY misses DESC, c.ease_factor LIMIT 10`);

  const learned = new Set((await all(`SELECT word FROM cards c WHERE ${scope("c")} AND language='Japanese' AND repetitions>2`)).map((r) => r.word));
  for (const r of (await db.execute("SELECT word FROM known_words WHERE language='Japanese'")).rows) learned.add(r.word);
  const levels = new Map<number, { level: number; total: number; learned: number }>();
  if (learned.size) {
    for (const { jlpt, word } of (await (await getDictDB()).execute("SELECT jlpt, word FROM entries WHERE jlpt IS NOT NULL ORDER BY jlpt DESC")).rows) {
      const l = levels.get(Number(jlpt)) ?? { level: Number(jlpt), total: 0, learned: 0 };
      l.total++;
      if (learned.has(word)) l.learned++;
      levels.set(l.level, l);
    }
  }
  // The last 7 days against the 7 before them, so a week that has just begun isn't compared with a whole one
  const week = async (from: number, to: number) => {
    const [r] = await all(
      `SELECT COUNT(*) reviews, SUM(first=0) asked, SUM(first=0 AND quality>${AGAIN}) correct,
         COUNT(DISTINCT CASE WHEN practice=0 AND quality>${AGAIN} AND json_extract(before,'$.repetitions')=2 THEN card_id END) learned
       FROM ${reviews} r WHERE ${scope("r")} AND reviewed_at>=? AND reviewed_at<?`, [dayStart(from), dayStart(to)]);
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
    history, streak, upcoming, hardest, levels: [...levels.values()],
    accuracy: Number(remembered.total) ? Math.round((Number(remembered.correct) / Number(remembered.total)) * 100) : null,
    total: Number(counts.total), started: Number(counts.started ?? 0), learned: Number(counts.learned ?? 0),
  };
}

// One day: the words answered (missed ones first), the words looked up and the time spent.
// Searches belong to a language, not a deck, and time to Kotoba as a whole.
export async function studyDay(day: string, deckId: string | null) {
  const db = getDB();
  const reviews = deckId ? "reviews" : ALL_REVIEWS;
  const words = (await db.execute({
    sql: `SELECT COALESCE(c.word, x.word) word, COALESCE(c.reading, json_extract(x.data,'$.reading')) reading,
            COALESCE(c.translation, json_extract(x.data,'$.translation')) translation,
            COUNT(*) answers, SUM(r.quality<=${AGAIN}) misses, MAX(r.first) first
          FROM ${reviews} r LEFT JOIN cards c ON c.id=r.card_id LEFT JOIN deleted_cards x ON x.id=r.card_id
          WHERE ${DAY}=? AND ${deckId ? "r.deck_id=?" : "r.deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL)"} AND COALESCE(c.word, x.word) IS NOT NULL
          GROUP BY r.card_id ORDER BY misses DESC, MIN(r.reviewed_at)`,
    args: deckId ? [day, deckId] : [day],
  })).rows;
  const searches = (await db.execute({
    sql: `SELECT word, reading, translation FROM searches WHERE date(searched_at,'unixepoch','localtime')=?
          ${deckId ? "AND language=(SELECT language FROM decks WHERE id=?)" : ""} ORDER BY searched_at, id`,
    args: deckId ? [day, deckId] : [day],
  })).rows;
  const [{ seconds }] = (await db.execute({ sql: "SELECT COALESCE(SUM(seconds),0) seconds FROM activity WHERE kind='time' AND day=?", args: [day] })).rows;
  return { words, searches, seconds: Number(seconds) };
}
