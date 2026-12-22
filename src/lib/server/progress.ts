// Numbers for the progress page. Without a deck they cover every deck that isn't in the trash.
import { AGAIN } from "$lib/srs";
import { getDB } from "./db";
import { getDictDB } from "./dictionaries";
import { dayStart } from "./study";

const HISTORY = 30, FORECAST = 14;
const DAY = "date(reviewed_at,'unixepoch','localtime')";
const dayName = (offset: number) => new Date(dayStart(offset) * 1000).toLocaleDateString("sv");

export async function progress(deckId: string | null) {
  const db = getDB();
  const scope = (alias: string) => (deckId ? `${alias}.deck_id=?` : `${alias}.deck_id IN (SELECT id FROM decks WHERE deleted_at IS NULL)`);
  const args = deckId ? [deckId] : [];
  const all = async (sql: string, extra: (string | number)[] = []) => (await db.execute({ sql, args: [...args, ...extra] })).rows as any[];

  const byDay = new Map((await all(
    `SELECT ${DAY} day, COUNT(*) total, SUM(quality>${AGAIN}) correct FROM reviews r WHERE ${scope("r")} GROUP BY day`)).map((r) => [r.day, r]));
  const history = Array.from({ length: HISTORY }, (_, i) => {
    const day = dayName(i - HISTORY + 1);
    return { day, total: Number(byDay.get(day)?.total ?? 0), correct: Number(byDay.get(day)?.correct ?? 0) };
  });
  // Today only counts once something was reviewed, but doesn't break the streak before that
  let streak = 0;
  for (let i = byDay.has(dayName(0)) ? 0 : -1; byDay.has(dayName(i)); i--) streak++;

  const [remembered] = await all(
    `SELECT COUNT(*) total, SUM(quality>${AGAIN}) correct FROM reviews r WHERE ${scope("r")} AND first=0 AND reviewed_at>=?`, [dayStart(1 - HISTORY)]);
  const dues = (await all(`SELECT due_date FROM cards c WHERE ${scope("c")} AND last_quality>=0 AND due_date<?`, [dayStart(FORECAST)])).map((r) => Number(r.due_date));
  const upcoming = Array.from({ length: FORECAST }, (_, i) => ({
    day: dayName(i),
    total: dues.filter((d) => d < dayStart(i + 1) && (i === 0 || d >= dayStart(i))).length, // overdue cards count as today
  }));
  const [counts] = await all(`SELECT COUNT(*) total, SUM(last_quality>=0) started, SUM(repetitions>2) learned FROM cards c WHERE ${scope("c")}`);
  const hardest = await all(
    `SELECT c.id, c.word, c.reading, c.translation, COUNT(*) misses FROM reviews r JOIN cards c ON c.id=r.card_id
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
  return {
    history, streak, upcoming, hardest, levels: [...levels.values()],
    accuracy: Number(remembered.total) ? Math.round((Number(remembered.correct) / Number(remembered.total)) * 100) : null,
    total: Number(counts.total), started: Number(counts.started ?? 0), learned: Number(counts.learned ?? 0),
  };
}
