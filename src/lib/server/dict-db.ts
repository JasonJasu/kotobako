// The database of installed dictionaries.
import { createClient, type Client } from "@libsql/client";
import { join } from "node:path";

export const DICT_DB_PATH = process.env.DICT_DB_PATH ?? join(process.cwd(), "dictionaries.db");
export type Example = { text: string; en?: string };

let dbPromise: Promise<Client> | null = null;

// How a stroke is drawn: a line, or the shape of a brush stroke with the line that the brush follows
export type Stroke = string | { shape: string; line: string };

export function getDictDB(): Promise<Client> {
  dbPromise ??= openDB().catch((e) => {
    dbPromise = null;
    throw e;
  });
  return dbPromise;
}

const STROKES = "CREATE TABLE IF NOT EXISTS strokes (language TEXT, literal TEXT, paths TEXT, pack TEXT, PRIMARY KEY (language, literal))";

async function openDB() {
  const db = createClient({ url: `file:${DICT_DB_PATH}` });
  // WAL keeps lookups working while a dictionary is being installed
  await db.execute("PRAGMA journal_mode=WAL");
  // Before Chinese had stroke order, a character could only have one
  const strokes = (await db.execute("PRAGMA table_info(strokes)")).rows;
  if (strokes.length && !strokes.some((c) => c.name === "language")) {
    await db.batch([
      "ALTER TABLE strokes RENAME TO old_strokes", STROKES,
      "INSERT INTO strokes SELECT p.language, s.literal, s.paths, s.pack FROM old_strokes s JOIN packs p ON p.id=s.pack", "DROP TABLE old_strokes",
    ], "write");
  }
  await db.batch([
    `CREATE TABLE IF NOT EXISTS packs (id TEXT PRIMARY KEY, language TEXT NOT NULL,
      entries INTEGER NOT NULL, installed_at INTEGER DEFAULT (unixepoch()))`,
    `CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY, pack TEXT NOT NULL,
      language TEXT NOT NULL, word TEXT NOT NULL, word_class TEXT NOT NULL,
      common INTEGER NOT NULL, senses TEXT NOT NULL, examples TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS entries_pack ON entries(pack, common)`,
    // Every spelling of an entry; the lowest rank is the best match for that spelling
    `CREATE TABLE IF NOT EXISTS forms (language TEXT, form TEXT, rank REAL, entry_id INTEGER,
      reading TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS forms_lookup ON forms(language, form, rank)`,
    // Inflected form → dictionary form (Japanese uses kuromoji instead)
    `CREATE TABLE IF NOT EXISTS inflections (language TEXT, form TEXT, lemma TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS inflections_lookup ON inflections(language, form)`,
    `CREATE TABLE IF NOT EXISTS kanji (literal TEXT PRIMARY KEY, grade INTEGER,
      meanings TEXT, readings TEXT, pack TEXT)`,
    `CREATE TABLE IF NOT EXISTS pitch (word TEXT, reading TEXT, accents TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS pitch_lookup ON pitch(word)`,
    `CREATE INDEX IF NOT EXISTS pitch_reading ON pitch(reading)`,
    // How a verb or adjective conjugates; an empty kind means it has no table
    `CREATE TABLE IF NOT EXISTS conjugations (word TEXT, reading TEXT, word_class TEXT, kind TEXT, rank REAL, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS conjugations_lookup ON conjugations(word)`,
    // The common readings of one entry, when it has several: 日本 is にほん and にっぽん
    `CREATE TABLE IF NOT EXISTS readings (word TEXT, reading TEXT, entry_id INTEGER, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS readings_lookup ON readings(word)`,
    // Words with a meaning in common share a synset; the weight says how much of the word's use that meaning is
    `CREATE TABLE IF NOT EXISTS synonyms (word TEXT, reading TEXT, synset TEXT, weight REAL, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS synonyms_reading ON synonyms(reading)`,
    `CREATE INDEX IF NOT EXISTS synonyms_synset ON synonyms(synset)`,
    // Meanings that are opposites
    `CREATE TABLE IF NOT EXISTS contrasts (synset TEXT, opposite TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS contrasts_synset ON contrasts(synset)`,
    // JMdict's own references from one entry to another: related or antonym
    `CREATE TABLE IF NOT EXISTS links (entry_id INTEGER, kind TEXT, word TEXT, reading TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS links_entry ON links(entry_id)`,
    `CREATE INDEX IF NOT EXISTS links_kind ON links(kind) WHERE kind='antonym'`,
    // Names of people and places; the sound is the reading in hiragana
    `CREATE TABLE IF NOT EXISTS names (word TEXT, reading TEXT, sound TEXT, kinds TEXT, meaning TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS names_word ON names(word)`,
    `CREATE INDEX IF NOT EXISTS names_sound ON names(sound)`,
    // Explanations in the language itself, by the word they are listed under; the data says which spelling and reading they are for
    `CREATE TABLE IF NOT EXISTS explanations (word TEXT, kind TEXT, data TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS explanations_word ON explanations(word)`,
    // How hard words are, for languages whose dictionary doesn't say. The lowest place is the most useful word of its level.
    `CREATE TABLE IF NOT EXISTS levels (language TEXT, word TEXT, level INTEGER, place REAL, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS levels_word ON levels(language, word)`,
    `CREATE TABLE IF NOT EXISTS sentences (language TEXT, text TEXT, en TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS sentences_language ON sentences(language)`,
    // The sentences worth showing for each form of a word, as it is written in them
    `CREATE TABLE IF NOT EXISTS sentence_words (language TEXT, word TEXT, sentence INTEGER, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS sentence_words_lookup ON sentence_words(language, word)`,
    STROKES,
    `CREATE TABLE IF NOT EXISTS parts (literal TEXT, part TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS parts_lookup ON parts(part, literal)`,
    `CREATE INDEX IF NOT EXISTS parts_of ON parts(literal)`,
  ], "write");
  // Columns added later; empty until the dictionary is updated
  for (const [table, column] of [["entries", "jlpt"], ["kanji", "strokes"], ["packs", "version"], ["packs", "checked_at"], ["sentences", "id"]]) {
    const columns = (await db.execute(`PRAGMA table_info(${table})`)).rows;
    if (!columns.some((c) => c.name === column)) await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${column === "version" ? "TEXT" : "INTEGER"}`);
  }
  await db.execute("CREATE INDEX IF NOT EXISTS entries_jlpt ON entries(jlpt) WHERE jlpt IS NOT NULL");
  await db.execute("CREATE INDEX IF NOT EXISTS sentences_id ON sentences(id)");
  // Search index over the English meanings; filled here for dictionaries installed before it existed
  const indexed = await db.execute("SELECT 1 FROM sqlite_master WHERE name='glosses'");
  if (!indexed.rows.length) {
    await db.batch([
      "CREATE VIRTUAL TABLE glosses USING fts5(senses, content='', contentless_delete=1, tokenize='porter unicode61')",
      "INSERT INTO glosses(rowid, senses) SELECT id, senses FROM entries WHERE language<>'English'",
    ], "write");
    await db.execute("PRAGMA wal_checkpoint(TRUNCATE)");
  }
  return db;
}
