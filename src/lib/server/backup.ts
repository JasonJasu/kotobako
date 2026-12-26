// Full export and restore as one JSON file.
import { createClient } from "@libsql/client";
import { join } from "node:path";
import { isBackup, isDeckFile } from "#lib/file-kinds.ts";
import { backupDatabase, backupDir, getDB, insertAll, listBackups } from "./db";
import { MOST_ROWS } from "./pace";

const FORMAT = 1;
const TABLES = ["decks", "cards", "deleted_cards", "known_words", "reviews", "searches", "activity", "settings"];
const PRIVATE_SETTINGS = ["password", "sessions", "backup_downloaded"]; // never leave this computer

export async function exportAll(db = getDB()) {
  const existing = (await db.execute("SELECT name FROM sqlite_master WHERE type='table'")).rows.map((r) => r.name); // old copies have fewer
  const tables: Record<string, unknown[]> = {};
  for (const table of TABLES) tables[table] = existing.includes(table) ? (await db.execute(`SELECT * FROM ${table}`)).rows.map((r) => ({ ...r })) : [];
  tables.settings = tables.settings.filter((s: any) => !PRIVATE_SETTINGS.includes(s.key));
  return { app: "kotobako", format: FORMAT, created: new Date().toISOString(), tables };
}

// Replaces everything. A copy of the current database is saved first, and a bad file changes nothing.
export async function restoreAll(data: any) {
  if (isDeckFile(data)) throw new Error("This file holds one deck. Open it with Decks → Open deck file.");
  if (!isBackup(data) || typeof data.tables !== "object" || !Array.isArray(data.tables?.decks) || !Array.isArray(data.tables?.cards)) {
    throw new Error("This isn't a Kotobako backup file");
  }
  if (data.format > FORMAT) throw new Error("This backup was made by a newer version of Kotobako");

  const rows = TABLES.reduce((n, t) => n + (Array.isArray(data.tables[t]) ? data.tables[t].length : 0), 0);
  if (rows > MOST_ROWS) throw new Error("This backup is too large to restore here");

  const db = getDB();
  const statements: { sql: string; args: any[] }[] = [];
  for (const table of TABLES) {
    const columns = (await db.execute(`PRAGMA table_info(${table})`)).rows.map((r) => String(r.name));
    const keep = table === "settings" ? ` WHERE key NOT IN (${PRIVATE_SETTINGS.map((k) => `'${k}'`).join(",")})` : "";
    // Children first, because cards refer to decks
    statements.unshift({ sql: `DELETE FROM ${table}${keep}`, args: [] });
    const added: Record<string, string | number | null>[] = [];
    for (const row of data.tables[table] ?? []) {
      if (table === "settings" && PRIVATE_SETTINGS.includes(row.key)) continue;
      const used = columns.filter((c) => row[c] !== undefined);
      if (!used.length || used.some((c) => row[c] !== null && !["string", "number"].includes(typeof row[c]))) {
        throw new Error(`The backup has an invalid row in ${table}`);
      }
      added.push(Object.fromEntries(used.map((c) => [c, row[c]])));
    }
    statements.push(...insertAll(table, added));
  }
  await backupDatabase("before-restore");
  await db.batch(statements, "write");
  return { decks: data.tables.decks.length, cards: data.tables.cards.length };
}

// Goes back to one of the automatic copies in backups/
export async function restoreFile(name: string) {
  if (!listBackups().some((b) => b.name === name)) throw new Error("Backup not found");
  const db = createClient({ url: `file:${join(backupDir(), name)}` });
  try {
    return await restoreAll(await exportAll(db));
  } finally {
    db.close();
  }
}
