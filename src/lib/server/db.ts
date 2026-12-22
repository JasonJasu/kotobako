import { createClient, type Client } from "@libsql/client";
import { randomUUID } from "crypto";
import { join } from "path";

const DB_PATH = process.env.DB_PATH ?? join(process.cwd(), "kotoba.db");
let _client: Client | null = null;

export function getDB(): Client {
  if (!_client) _client = createClient({ url: `file:${DB_PATH}` }); // prettier-ignore
  return _client;
}

export async function initializeDB(db: Client): Promise<Client> {
  await db.execute(`CREATE TABLE IF NOT EXISTS decks (
		id TEXT PRIMARY KEY, name TEXT NOT NULL, language TEXT DEFAULT 'Japanese',
		created_at INTEGER DEFAULT (unixepoch())
	)`);
  // deck_id is nullable — NULL means "dictionary lookup only, not in a deck"
  await db.execute(`CREATE TABLE IF NOT EXISTS cards (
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
	)`);

  // Words the user already knows; article import hides them
  await db.execute(`CREATE TABLE IF NOT EXISTS known_words (
		word TEXT NOT NULL, language TEXT NOT NULL, PRIMARY KEY (language, word)
	)`);

  const r = await db.execute("SELECT id FROM decks LIMIT 1");
  if (r.rows.length === 0) {
    await db.execute({
      sql: "INSERT INTO decks (id, name, language) VALUES (?,?,?)",
      args: [randomUUID(), "My Words", "Japanese"],
    });
  }

  console.log("🚀 Database initialization is completed!");
  return db;
}
