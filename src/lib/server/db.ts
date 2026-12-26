import { createClient, type Client } from "@libsql/client";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { PREVIEW } from "./preview";
import { ACCOUNTS, asUser, currentUser, VISITOR } from "./user";

const DB_PATH = process.env.DB_PATH ?? join(process.cwd(), "kotobako.db");
export const DATA_DIR = dirname(DB_PATH);
export const BACKUP_DIR = join(DATA_DIR, "backups");
export const backupDir = () => (ACCOUNTS ? join(userFolder(currentUser()), "backups") : BACKUP_DIR);
const KEEP_BACKUPS = ACCOUNTS ? 7 : 20;
// With accounts: how large one person's file may get, and all their copies together
export const LIMIT = (Number(process.env.KOTOBAKO_USER_MB) || 100) * 2 ** 20;
let _client: Client | null = null;

// Until December 2026 Kotobako was called Kotoba, and its file kotoba.db. It gets the new name the first time it is opened.
// While another program uses it, or when it wasn't closed properly, it is opened under the old name, and renamed another time.
function dataFile(): string {
  if (PREVIEW) return join(dirname(DB_PATH), "preview.db");
  const old = join(dirname(DB_PATH), "kotoba.db");
  if (basename(DB_PATH) !== "kotobako.db" || existsSync(DB_PATH) || !existsSync(old)) return DB_PATH;
  if (existsSync(`${old}-journal`) || existsSync(`${old}-wal`)) return old;
  try { renameSync(old, DB_PATH); return DB_PATH; } catch { return old; }
}

// With accounts, everyone has a file of their own. It is opened before a request is answered, and closed when it hasn't been used for a while.
const IDLE = 60 * 60_000;
const open = new Map<string, { client: Client; used: number; ready: Promise<void> }>();
export function userFolder(id: string): string {
  if (!/^[\da-f-]{36}$/.test(id)) throw new Error("Not an account");
  return join(DATA_DIR, "users", id);
}
// Returns whether the file was made just now
export async function openUser(id: string): Promise<boolean> {
  for (const [other, o] of open) if (other !== id && Date.now() - o.used > IDLE) { open.delete(other); o.client.close(); }
  const found = open.get(id);
  if (found) { found.used = Date.now(); await found.ready; return false; }
  const path = join(userFolder(id), "kotobako.db"), isNew = !existsSync(path);
  mkdirSync(userFolder(id), { recursive: true });
  const client = createClient({ url: `file:${path}` });
  const ready = Promise.resolve().then(() => asUser(id, () => initializeDB(client))).then(() => {});
  open.set(id, { client, used: Date.now(), ready });
  try { await ready; } catch (e) { open.delete(id); client.close(); throw e; }
  return isNew;
}
export async function closeUser(id: string) {
  const found = open.get(id);
  open.delete(id);
  await found?.ready.catch(() => {});
  found?.client.close();
}

// The sample decks for visitors, in a file apart from everyone's cards. It only holds those, so it is made anew at every start.
let samples: Client | null = null;
export async function openSamples() {
  const path = join(DATA_DIR, "preview.db");
  mkdirSync(DATA_DIR, { recursive: true });
  for (const end of ["", "-journal", "-wal", "-shm"]) rmSync(path + end, { force: true });
  const client = createClient({ url: `file:${path}` });
  await asUser(VISITOR, () => initializeDB(client));
  samples = client;
}
export function closeSamples() { samples?.close(); samples = null; }

function userDB(): Client {
  if (currentUser() === VISITOR) {
    if (!samples) throw new Error("There are no sample decks here");
    return samples;
  }
  const found = open.get(currentUser());
  if (!found) throw new Error("This account isn't open");
  found.used = Date.now();
  return found.client;
}

export function getDB(): Client {
  if (ACCOUNTS) return userDB();
  if (!_client) _client = createClient({ url: `file:${dataFile()}` }); // prettier-ignore
  return _client;
}

// Each entry upgrades the database by one version. Only ever append to this list.
const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS decks (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, language TEXT DEFAULT 'Japanese',
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      deck_id TEXT,
      word TEXT NOT NULL,
      language TEXT NOT NULL,
      meaning TEXT,
      reading TEXT,
      examples TEXT DEFAULT '[]',
      words TEXT DEFAULT '[]',
      translation TEXT,
      difficulty_hint TEXT DEFAULT 'intermediate',
      frequency_hint TEXT DEFAULT 'sometimes',
      word_class TEXT DEFAULT 'other',
      interval INTEGER DEFAULT 1,
      ease_factor REAL DEFAULT 2.5,
      repetitions INTEGER DEFAULT 0,
      due_date INTEGER DEFAULT (unixepoch()),
      last_quality INTEGER DEFAULT -1,
      is_discovery INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY (deck_id) REFERENCES decks(id)
    )`,
    // Words the user already knows; article import hides them
    `CREATE TABLE IF NOT EXISTS known_words (
      word TEXT NOT NULL, language TEXT NOT NULL, PRIMARY KEY (language, word)
    )`,
  ],
  [
    "ALTER TABLE cards ADD COLUMN learning INTEGER DEFAULT 0",
    // Hard used to be stored as 2
    "UPDATE cards SET last_quality=3 WHERE last_quality=2",
    // `before` holds the card's schedule from before the review, so it can be undone
    `CREATE TABLE reviews (
      id TEXT PRIMARY KEY, card_id TEXT NOT NULL, deck_id TEXT, reviewed_at INTEGER NOT NULL, quality INTEGER NOT NULL,
      first INTEGER NOT NULL, practice INTEGER NOT NULL, before TEXT NOT NULL
    )`,
    "CREATE INDEX reviews_by_deck ON reviews(deck_id, reviewed_at)",
    "CREATE INDEX reviews_by_card ON reviews(card_id)",
    "CREATE INDEX cards_by_deck ON cards(deck_id, due_date)",
    "CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  ],
  ["ALTER TABLE decks ADD COLUMN deleted_at INTEGER"], // set while a deck is in the trash
  [
    // `data` is the whole card as JSON
    `CREATE TABLE deleted_cards (
      id TEXT PRIMARY KEY, deck_id TEXT, word TEXT NOT NULL, data TEXT NOT NULL, deleted_at INTEGER DEFAULT (unixepoch())
    )`,
  ],
  [
    `CREATE TABLE searches (
      language TEXT NOT NULL, word TEXT NOT NULL, reading TEXT NOT NULL, translation TEXT NOT NULL, entry_id INTEGER,
      times INTEGER NOT NULL, searched_at INTEGER NOT NULL, PRIMARY KEY (language, word, reading)
    )`,
  ],
  [
    // One row for each day a word was looked up
    "ALTER TABLE searches RENAME TO old_searches",
    `CREATE TABLE searches (
      id INTEGER PRIMARY KEY, language TEXT NOT NULL, word TEXT NOT NULL, reading TEXT NOT NULL, translation TEXT NOT NULL,
      entry_id INTEGER, searched_at INTEGER NOT NULL
    )`,
    "INSERT INTO searches (language, word, reading, translation, entry_id, searched_at) SELECT language, word, reading, translation, entry_id, searched_at FROM old_searches ORDER BY searched_at",
    "DROP TABLE old_searches",
    "CREATE INDEX searches_by_time ON searches(language, searched_at)",
  ],
  [
    // Daily totals of what was done: time on a page, words played, kanji opened, searches that found nothing
    `CREATE TABLE activity (
      day TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL, language TEXT NOT NULL,
      times INTEGER NOT NULL, seconds INTEGER NOT NULL, PRIMARY KEY (day, kind, detail, language)
    )`,
    "ALTER TABLE reviews ADD COLUMN mode TEXT", // how the card was asked
  ],
  ["ALTER TABLE cards ADD COLUMN notes TEXT"], // the user's own
];

// Adds many rows with few statements: one for each row keeps the computer busy for seconds when a file is large.
// Rows that leave out a column get its default. The names of tables and columns have to be trusted ones.
export function insertAll(table: string, rows: Record<string, string | number | null>[]): { sql: string; args: string[] }[] {
  const statements: { sql: string; args: string[] }[] = [];
  let columns = "", part: unknown[][] = [];
  const add = () => {
    if (part.length) statements.push({ sql: `INSERT INTO ${table} (${columns}) SELECT ${part[0].map((_, i) => `value->>${i}`).join(",")} FROM json_each(?)`, args: [JSON.stringify(part)] });
    part = [];
  };
  for (const row of rows) {
    const names = Object.keys(row).join(",");
    if (names !== columns || part.length >= 1000) { add(); columns = names; }
    part.push(Object.values(row));
  }
  add();
  return statements;
}

// Copies the whole database to backups/ and returns the new file's path
export async function backupDatabase(reason: string): Promise<string> {
  const folder = backupDir();
  mkdirSync(folder, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const path = join(folder, `kotobako-${stamp}-${randomUUID().slice(0, 4)}-${reason}.db`);
  await getDB().execute({ sql: "VACUUM INTO ?", args: [path] });
  // Daily copies are counted apart, so they never push out the ones made before an upgrade or a restore
  const daily = (f: { name: string }) => f.name.endsWith("-daily.db");
  const same = listBackups().filter((f) => daily(f) === (reason === "daily"));
  for (const f of same.slice(KEEP_BACKUPS)) {
    try { rmSync(join(folder, f.name)); } catch { /* still open after a restore: removed next time */ }
  }
  // The newest copy always stays
  if (ACCOUNTS) {
    let total = 0;
    for (const [i, f] of listBackups().entries()) {
      try { total += statSync(join(folder, f.name)).size; if (i && total > LIMIT) rmSync(join(folder, f.name)); } catch { /* gone, or still open */ }
    }
  }
  return path;
}

// Newest first
export function listBackups(): { name: string; made: number; reason: string }[] {
  const folder = backupDir();
  if (!existsSync(folder)) return [];
  return readdirSync(folder).flatMap((name) => {
    const m = name.match(/^kotoba(?:ko)?-(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)-(\d\d)-\w{4}-(.+)\.db$/);
    return m ? [{ name, made: Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}Z`), reason: m[5] }] : [];
  }).sort((a, b) => b.made - a.made || (a.name < b.name ? 1 : -1));
}

const digest = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const checked = new Map<string, string>(); // the day of the last check, for each folder

// One copy a day, skipped when nothing has changed since the last one
export async function dailyBackup(now = new Date()): Promise<string | null> {
  const day = now.toDateString(), folder = backupDir();
  if (checked.get(folder) === day) return null;
  const last = listBackups().find((b) => b.reason === "daily");
  if (last && new Date(last.made).toDateString() === day) return null;
  const path = await backupDatabase("daily");
  checked.set(folder, day);
  if (last && existsSync(join(folder, last.name)) && digest(join(folder, last.name)) === digest(path)) {
    rmSync(path);
    return null;
  }
  return path;
}

export const FIRST_DECK = { name: "My Words", language: "Japanese" };

export async function initializeDB(db: Client): Promise<Client> {
  const version = Number((await db.execute("PRAGMA user_version")).rows[0].user_version);
  if (version > MIGRATIONS.length) throw new Error("kotobako.db was made by a newer version of Kotobako");
  if (version < MIGRATIONS.length) {
    const hasData = (await db.execute("SELECT 1 FROM sqlite_master WHERE name='cards'")).rows.length > 0;
    if (hasData) await backupDatabase("before-update");
    for (let v = version; v < MIGRATIONS.length; v++) {
      await db.batch([...MIGRATIONS[v], `PRAGMA user_version=${v + 1}`], "write");
    }
  }

  if (!(await db.execute("SELECT id FROM decks WHERE deleted_at IS NULL LIMIT 1")).rows.length) {
    await db.execute({
      sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)",
      args: [randomUUID(), FIRST_DECK.name, FIRST_DECK.language],
    });
  }
  return db;
}
