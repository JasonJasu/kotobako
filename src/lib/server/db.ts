import { createClient, type Client } from "@libsql/client";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const DB_PATH = process.env.DB_PATH ?? join(process.cwd(), "kotoba.db");
const BACKUP_DIR = join(dirname(DB_PATH), "backups");
const KEEP_BACKUPS = 20;
let _client: Client | null = null;

export function getDB(): Client {
  if (!_client) _client = createClient({ url: `file:${DB_PATH}` }); // prettier-ignore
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
];

// Copies the whole database to backups/ and returns the new file's path
export async function backupDatabase(reason: string): Promise<string> {
  mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const path = join(BACKUP_DIR, `kotoba-${stamp}-${randomUUID().slice(0, 4)}-${reason}.db`);
  await getDB().execute({ sql: "VACUUM INTO ?", args: [path] });
  const old = readdirSync(BACKUP_DIR).filter((f) => /^kotoba-.*\.db$/.test(f)).sort().slice(0, -KEEP_BACKUPS);
  for (const f of old) rmSync(join(BACKUP_DIR, f));
  return path;
}

export async function initializeDB(db: Client): Promise<Client> {
  const version = Number((await db.execute("PRAGMA user_version")).rows[0].user_version);
  if (version > MIGRATIONS.length) throw new Error("kotoba.db was made by a newer version of Kotoba");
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
      args: [randomUUID(), "My Words", "Japanese"],
    });
  }
  return db;
}
