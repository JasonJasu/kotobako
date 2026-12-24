// Installable dictionary add-ons. Data lives in its own SQLite file so it can be
// removed or rebuilt without touching decks and review history.
import { createClient, type Client, type InValue, type Transaction } from "@libsql/client";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { rm, statfs } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough, Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import type { Kind } from "#lib/conjugate.ts";
import { toHiragana } from "#lib/romaji.ts";
import { formMeaning, germanRank, isPlace, onlyAnother, PERSONAL, plainMeaning, withArticle } from "./german";
import { NOT_A_FORM, PLAIN_MEANING, pointsTo, USUAL_CLASS } from "./indonesian";

const DICT_DB_PATH = process.env.DICT_DB_PATH ?? join(process.cwd(), "dictionaries.db");

type Format = "wordnet" | "strokes" | "parts" | "pitch" | "jlpt" | "jmdict" | "names" | "kanjidic" | "cedict" | "wiktionary";
type Source = { format: Format; url: string; level?: number } | { format: Format; repo: string; asset: RegExp };
interface Pack {
  id: string;
  language: string;
  name: string;
  downloadMB: number;
  credit: string;
  extra?: boolean; // adds to a dictionary instead of being one
  sources: Source[];
}

const wiktionary = (language: string, downloadMB: number): Pack => ({
  id: `wiktionary-${language.toLowerCase()}`,
  language,
  name: "Wiktionary",
  downloadMB,
  credit: "Wiktionary via kaikki.org, CC BY-SA",
  sources: [{ format: "wiktionary", url: `https://kaikki.org/dictionary/${language}/kaikki.org-dictionary-${language}.jsonl.gz` }],
});

const JMDICT_REPO = "scriptin/jmdict-simplified";
const JLPT_LISTS = "https://raw.githubusercontent.com/stephenmk/yomitan-jlpt-vocab/b062d4e38c4bdd0950ae1d4ec55f04b176182e03/original_data";

// To support another language, add an entry here (and a parser if the format is new).
export const PACKS: Pack[] = [
  {
    id: "jmdict",
    language: "Japanese",
    name: "JMdict + KANJIDIC",
    downloadMB: 16,
    credit: "JMdict/KANJIDIC © EDRDG, CC BY-SA 4.0. Examples: Tatoeba, CC BY 2.0. JLPT levels (unofficial): Jonathan Waller, tanos.co.uk, CC BY",
    sources: [
      // Before the dictionary, which links each word to its level
      ...[5, 4, 3, 2, 1].map((level): Source => ({ format: "jlpt", level, url: `${JLPT_LISTS}/n${level}.csv` })),
      { format: "jmdict", repo: JMDICT_REPO, asset: /^jmdict-examples-eng-.*\.json\.tgz$/ },
      { format: "kanjidic", repo: JMDICT_REPO, asset: /^kanjidic2-en-.*\.json\.tgz$/ },
    ],
  },
  {
    id: "jmnedict",
    language: "Japanese",
    name: "Names of people and places",
    downloadMB: 14,
    credit: "JMnedict © EDRDG, CC BY-SA 4.0",
    extra: true,
    sources: [{ format: "names", repo: JMDICT_REPO, asset: /^jmnedict-all-.*\.json\.tgz$/ }],
  },
  {
    id: "pitch-accent",
    language: "Japanese",
    name: "Pitch accent",
    downloadMB: 3,
    credit: "Kanjium by Uros O., CC BY-SA 4.0",
    extra: true,
    sources: [{ format: "pitch", url: "https://raw.githubusercontent.com/mifunetoshiro/kanjium/685d4d723d6d20bf9beb169103aeac188eb067ad/data/source_files/raw/accents.txt" }],
  },
  {
    id: "kanji-strokes",
    language: "Japanese",
    name: "Stroke order + kanji parts",
    downloadMB: 4,
    credit: "Strokes: KanjiVG © Ulrich Apel, CC BY-SA 3.0. Parts: KRADFILE © EDRDG, CC BY-SA 4.0",
    extra: true,
    sources: [
      { format: "strokes", repo: "KanjiVG/kanjivg", asset: /^kanjivg-\d+\.xml\.gz$/ },
      { format: "parts", repo: JMDICT_REPO, asset: /^kradfile-.*\.json\.tgz$/ },
    ],
  },
  {
    id: "japanese-wordnet",
    language: "Japanese",
    name: "Similar words",
    downloadMB: 49,
    credit: "Japanese WordNet © 2009-2011 NICT, 2012-2026 Francis Bond and Takayuki Kuribayashi",
    extra: true,
    sources: [{ format: "wordnet", repo: "bond-lab/wnja", asset: /^wnja-[\d.]+\.xml$/ }],
  },
  {
    id: "cc-cedict",
    language: "Chinese",
    name: "CC-CEDICT",
    downloadMB: 4,
    credit: "CC-CEDICT via MDBG, CC BY-SA 4.0",
    sources: [{ format: "cedict", url: "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz" }],
  },
  wiktionary("Korean", 22),
  wiktionary("Indonesian", 11),
  wiktionary("German", 99),
  wiktionary("French", 59),
  wiktionary("Spanish", 103),
  wiktionary("Russian", 91),
  wiktionary("English", 534),
];

// ── Database ────────────────────────────────────────────────────────────

let dbPromise: Promise<Client> | null = null;

export function getDictDB(): Promise<Client> {
  dbPromise ??= openDB().catch((e) => {
    dbPromise = null;
    throw e;
  });
  return dbPromise;
}

async function openDB() {
  const db = createClient({ url: `file:${DICT_DB_PATH}` });
  // WAL keeps lookups working while a dictionary is being installed
  await db.execute("PRAGMA journal_mode=WAL");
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
    `CREATE TABLE IF NOT EXISTS strokes (literal TEXT PRIMARY KEY, paths TEXT, pack TEXT)`,
    `CREATE TABLE IF NOT EXISTS parts (literal TEXT, part TEXT, pack TEXT)`,
    `CREATE INDEX IF NOT EXISTS parts_lookup ON parts(part, literal)`,
    `CREATE INDEX IF NOT EXISTS parts_of ON parts(literal)`,
  ], "write");
  // Columns added later; empty until the dictionary is updated
  for (const [table, column] of [["entries", "jlpt"], ["kanji", "strokes"], ["packs", "version"], ["packs", "checked_at"]]) {
    const columns = (await db.execute(`PRAGMA table_info(${table})`)).rows;
    if (!columns.some((c) => c.name === column)) await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${column === "version" ? "TEXT" : "INTEGER"}`);
  }
  await db.execute("CREATE INDEX IF NOT EXISTS entries_jlpt ON entries(jlpt) WHERE jlpt IS NOT NULL");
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

const REMIND_AFTER = 90 * 86400;
const LARGE = 200; // MB; only updated automatically when that is allowed separately
// A link to one fixed revision always gives the same file
const isFixed = (s: Source) => "url" in s && /\/[0-9a-f]{40}\//.test(s.url);

export async function listPacks(now = Date.now() / 1000) {
  const rows = (await (await getDictDB()).execute("SELECT * FROM packs")).rows;
  return PACKS.map(({ sources, ...pack }) => {
    const row = rows.find((r) => r.id === pack.id);
    const changes = sources.some((s) => !isFixed(s));
    // When it was last known to be the latest version
    const current = Math.max(Number(row?.installed_at ?? 0), Number(row?.checked_at ?? 0));
    return {
      ...pack, installed: !!row, entries: Number(row?.entries ?? 0), installing: installing.has(pack.id),
      changes, current, large: pack.downloadMB > LARGE, old: !!row && changes && now - current > REMIND_AFTER,
    };
  });
}

export async function installedLanguages(): Promise<string[]> {
  const extras = PACKS.filter((p) => p.extra).map((p) => p.id);
  const { rows } = await (await getDictDB()).execute("SELECT id, language FROM packs");
  return [...new Set(rows.filter((r) => !extras.includes(String(r.id))).map((r) => String(r.language)))];
}

const TABLES = ["entries", "forms", "inflections", "kanji", "pitch", "conjugations", "readings", "strokes", "parts", "synonyms", "contrasts", "links", "names"];

// In small steps, so Kotoba keeps answering while a large dictionary is cleared
async function clearPack(tx: Transaction, id: string) {
  const inSteps = async (...statements: string[]) => {
    for (let gone = 1; gone;) {
      for (const sql of statements) gone = (await tx.execute({ sql, args: [id] })).rowsAffected;
      await new Promise((r) => setImmediate(r));
    }
  };
  const batch = "SELECT id FROM entries WHERE pack=? ORDER BY common, id LIMIT 10000";
  await inSteps(`DELETE FROM glosses WHERE rowid IN (${batch})`, `DELETE FROM entries WHERE id IN (${batch})`);
  for (const table of TABLES) await inSteps(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE pack=? LIMIT 20000)`);
  await tx.execute({ sql: "DELETE FROM packs WHERE id=?", args: [id] });
}

export async function removePack(id: string) {
  if (installing.size) throw new Error("Wait for the current install to finish");
  const db = await getDictDB();
  const tx = await db.transaction("write");
  try {
    await clearPack(tx, id);
    await tx.commit();
  } finally {
    tx.close();
  }
  await db.execute("VACUUM");
}

// ── Installing ──────────────────────────────────────────────────────────

type Progress = (p: { phase: "download" | "import"; done: number; total: number }) => void;
const installing = new Set<string>();

// With `ifNewer`, returns null without downloading when the installed version is still the latest.
// With `careful`, a new version that lost many entries is refused.
export async function installPack(id: string, onProgress: Progress, { ifNewer = false, careful = false } = {}): Promise<number | null> {
  const pack = PACKS.find((p) => p.id === id);
  if (!pack) throw new Error("Unknown dictionary");
  if (installing.size) throw new Error("Another dictionary is already being installed");
  installing.add(id);
  const files: SourceFile[] = [];
  try {
    const db = await getDictDB();
    const old = (await db.execute({ sql: "SELECT version, entries FROM packs WHERE id=?", args: [id] })).rows[0];
    const found = await Promise.all(pack.sources.map(find));
    const version = found.every((f) => f.version) ? found.map((f) => f.version).join(" ") : null;
    const checked = () => db.execute({ sql: "UPDATE packs SET version=?, checked_at=unixepoch() WHERE id=?", args: [version, id] });
    if (ifNewer && version && old?.version === version) {
      await checked();
      return null;
    }
    if (careful) await checkSpace(pack);
    for (const [i, source] of pack.sources.entries()) {
      const path = join(tmpdir(), `kotoba-${randomUUID()}.gz`);
      files.push({ format: source.format, path, level: "level" in source ? source.level : undefined });
      await download(found[i], path, onProgress);
    }
    const least = careful ? Number(old?.entries ?? 0) * 0.8 : 0;
    const entries = await importPack(id, files, (done) => onProgress({ phase: "import", done, total: 0 }), least);
    await checked();
    return entries;
  } finally {
    installing.delete(id);
    await Promise.all(files.map((f) => rm(f.path, { force: true })));
  }
}

// The download, the new entries and the old ones are all on the disk for a while
async function checkSpace(pack: Pack) {
  const needed = pack.downloadMB * 5e6;
  for (const folder of [tmpdir(), dirname(DICT_DB_PATH)]) {
    const disk = await statfs(folder);
    if (disk.bavail * disk.bsize < needed) throw new Error(`It needs ${(needed / 1e9).toFixed(1)} GB of free disk space`);
  }
}

type Found = { url: string; sha256?: string; version?: string };

// Where a source's latest file is, and something that changes whenever the file does
async function find(source: Source): Promise<Found> {
  if ("url" in source) {
    if (isFixed(source)) return { url: source.url, version: "fixed" };
    const res = await fetch(source.url, { method: "HEAD", headers: { "User-Agent": "kotoba" }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    const version = res?.ok ? (res.headers.get("last-modified") ?? res.headers.get("etag")) : null;
    return { url: source.url, version: version ?? undefined };
  }
  const res = await fetch(`https://api.github.com/repos/${source.repo}/releases/latest`, {
    headers: { "User-Agent": "kotoba" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Could not find the latest dictionary release (${res.status})`);
  const asset = (await res.json()).assets?.find((a: any) => source.asset.test(a.name));
  if (!asset) throw new Error("The latest dictionary release has no matching file");
  return { url: asset.browser_download_url, sha256: asset.digest?.match(/^sha256:(.+)$/)?.[1], version: asset.browser_download_url };
}

async function download({ url, sha256 }: Found, path: string, onProgress: Progress) {
  const res = await fetch(url, { headers: { "User-Agent": "kotoba" } });
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  const total = Number(res.headers.get("content-length") ?? 0);
  const hash = createHash("sha256");
  let done = 0;
  let lastReport = 0;
  const meter = new Transform({
    transform(chunk, _enc, cb) {
      hash.update(chunk);
      done += chunk.length;
      if (done - lastReport > 500_000 || done === total) {
        lastReport = done;
        onProgress({ phase: "download", done, total });
      }
      cb(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(res.body as any), meter, createWriteStream(path));
  if (sha256 && hash.digest("hex") !== sha256) throw new Error("Download was corrupted, please try again");
}

type SourceFile = { format: Format; path: string; level?: number };

// Replaces the pack in one transaction, so a failed import leaves the old data intact.
export async function importPack(
  id: string,
  files: SourceFile[],
  onEntries: (n: number) => void = () => {},
  least = 0,
) {
  const pack = PACKS.find((p) => p.id === id);
  if (!pack) throw new Error("Unknown dictionary");
  const db = await getDictDB();
  const tx = await db.transaction("write");
  let entries = 0;
  try {
    await clearPack(tx, id);
    const maxId = (await tx.execute("SELECT COALESCE(MAX(id),0) n FROM entries")).rows[0].n;
    const w = new Writer(tx, pack, Number(maxId), onEntries);
    for (const { format, path, level } of files) {
      w.level = level ?? 0;
      const gunzip = ["jlpt", "pitch", "wordnet"].includes(format) ? new PassThrough() : createGunzip();
      createReadStream(path).on("error", (e) => gunzip.destroy(e)).pipe(gunzip);
      gunzip.setEncoding("utf8");
      let rest = "";
      // Iterating the stream directly (not via readline) makes a corrupt file throw here
      for await (const chunk of gunzip) {
        const lines = (rest + chunk).split("\n");
        rest = lines.pop()!;
        for (const line of lines) PARSERS[format](line, w);
        if (w.pending >= 5000) await w.flush();
      }
      if (rest) PARSERS[format](rest, w);
    }
    await w.flush();
    if (!w.entries) throw new Error("The dictionary file had no usable entries");
    if (w.entries < least) throw new Error("The new version is missing many entries, so the old one was kept");
    await tx.execute({ sql: "INSERT INTO packs (id,language,entries) VALUES (?,?,?)", args: [id, pack.language, w.entries] });
    await tx.commit();
    entries = w.entries;
  } finally {
    tx.close();
  }
  await db.execute("PRAGMA wal_checkpoint(TRUNCATE)");
  return entries;
}

export type Example = { text: string; en?: string };
interface NewEntry {
  word: string;
  wordClass: string;
  common?: boolean;
  senses: string[];
  labels?: string[]; // when each meaning is used: "slang, UK"
  examples?: Example[];
  forms: { form: string; rank: number; reading: string | null }[];
  jlpt?: number;
}

class Writer {
  entries = 0;
  pending = 0;
  level = 0; // of the JLPT list being read
  levels = new Map<string, number>(); // JMdict id → JLPT level
  get language() {
    return this.pack.language;
  }
  tags: Record<string, string> = {}; // JMdict's short codes → what they mean
  private rows: Record<string, InValue[][]> = { entries: [], forms: [], inflections: [], kanji: [], pitch: [], conjugations: [], readings: [], strokes: [], parts: [], synonyms: [], contrasts: [], links: [], names: [], "glosses(rowid, senses)": [] };
  constructor(
    private tx: Transaction,
    private pack: Pack,
    private lastId: number,
    private onEntries: (n: number) => void,
  ) {}

  private push(table: string, row: InValue[]) {
    this.rows[table].push(row);
    this.pending++;
  }
  entry(e: NewEntry) {
    const { id: pack, language } = this.pack;
    const id = ++this.lastId;
    this.entries++;
    const plain = e.senses.slice(0, 8);
    const senses = plain.map((s, i) => (e.labels?.[i] ? `(${e.labels[i]}) ${s}` : s));
    // Searching by meaning leaves the labels out: "music" would match every word about music
    if (language !== "English") this.push("glosses(rowid, senses)", [id, JSON.stringify(plain)]);
    this.push("entries", [id, pack, language, e.word, e.wordClass, e.common ? 1 : 0,
      JSON.stringify(senses), JSON.stringify((e.examples ?? []).slice(0, 4)), e.jlpt ?? null]);
    for (const f of e.forms) this.push("forms", [language, f.form, f.rank, id, f.reading, pack]);
  }
  inflection(form: string, lemma: string) {
    if (this.pack.language === "Indonesian" && NOT_A_FORM.has(form)) return;
    if (form !== lemma) this.push("inflections", [this.pack.language, form, lemma, this.pack.id]);
  }
  kanji(literal: string, grade: number | null, meanings: string[], readings: string[], strokes: number | null) {
    this.push("kanji", [literal, grade, meanings.join(", "), readings.join("、"), this.pack.id, strokes]);
  }
  name(word: string, reading: string, kinds: string[], meaning: string) {
    this.push("names", [word, reading, toHiragana(reading), kinds.join(","), meaning, this.pack.id]);
  }
  pitch(word: string, reading: string, accents: number[]) {
    this.entries++;
    this.push("pitch", [word, reading, JSON.stringify(accents), this.pack.id]);
  }
  conjugation(word: string, reading: string, wordClass: string, kind: string, rank: number) {
    this.push("conjugations", [word, toHiragana(reading), wordClass, kind, rank, this.pack.id]);
  }
  // For the entry added last
  readings(word: string, readings: string[]) {
    for (const reading of readings) this.push("readings", [word, reading, this.lastId, this.pack.id]);
  }
  // For the entry added last
  link(kind: "related" | "antonym", word: string, reading: string | null) {
    this.push("links", [this.lastId, kind, word, reading, this.pack.id]);
  }
  sense = { word: "", reading: "", uses: [] as { synset: string; count: number; confidence: number }[] }; // the word being read from WordNet
  synonyms() {
    const { word, reading, uses } = this.sense;
    // Half a use each, so meanings never met in WordNet's sample texts still count a little
    const total = uses.reduce((n, u) => n + u.count + 0.5, 0);
    for (const u of uses) this.push("synonyms", [word, reading || toHiragana(word), u.synset, ((u.count + 0.5) / total) * u.confidence, this.pack.id]);
    if (uses.length) this.entries++;
    this.sense = { word: "", reading: "", uses: [] };
  }
  synset = ""; // the meaning being read from WordNet
  contrast(opposite: string) {
    this.push("contrasts", [this.synset, opposite, this.pack.id]);
  }
  drawing = { literal: "", paths: [] as string[] }; // the character being read from the stroke file
  strokes() {
    if (this.drawing.literal && this.drawing.paths.length) {
      this.entries++;
      this.push("strokes", [this.drawing.literal, JSON.stringify(this.drawing.paths), this.pack.id]);
    }
    this.drawing = { literal: "", paths: [] };
  }
  parts(literal: string, parts: string[]) {
    for (const part of new Set(parts)) this.push("parts", [literal, part, this.pack.id]);
  }
  async flush() {
    for (const [table, rows] of Object.entries(this.rows)) {
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const tuple = `(${chunk[0].map(() => "?").join(",")})`;
        await this.tx.execute({ sql: `INSERT INTO ${table} VALUES ${chunk.map(() => tuple).join(",")}`, args: chunk.flat() });
      }
      this.rows[table] = [];
    }
    this.pending = 0;
    this.onEntries(this.entries);
    // The SQLite driver is synchronous: let the server answer other requests between batches
    await new Promise((r) => setImmediate(r));
  }
}

// ── Parsers: one line of a source file → rows ───────────────────────────

const PARSERS: Record<Format, (line: string, w: Writer) => void> = {
  // <LexicalEntry> <Lemma writtenForm="発表" …/> <Form writtenForm="はっぴょう" script="hira"/> <Sense synset="…"> <Count>3</Count> … </LexicalEntry>, then
  // <Synset id="…"> <SynsetRelation target="…" relType="antonym"/> … </Synset>
  wordnet(line, w) {
    const attribute = (name: string) => line.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
    if (line.includes("<Lemma ")) w.sense = { word: attribute("writtenForm") ?? "", reading: "", uses: [] };
    else if (line.includes("<Form ") && attribute("script") === "hira") w.sense.reading ||= attribute("writtenForm") ?? "";
    else if (line.includes("<Sense ")) w.sense.uses.push({ synset: attribute("synset") ?? "", count: 0, confidence: Number(attribute("confidenceScore") ?? 1) });
    else if (line.includes("<Count") && w.sense.uses.length) w.sense.uses.at(-1)!.count += Number(line.match(/>(\d+)</)?.[1] ?? 0);
    else if (line.includes("</LexicalEntry>")) w.synonyms();
    else if (line.includes("<Synset ")) w.synset = attribute("id") ?? "";
    else if (attribute("relType") === "antonym") w.contrast(attribute("target") ?? "");
  },

  // <kanji id="kvg:kanji_098df"> … <path d="…"/> … </kanji>
  strokes(line, w) {
    const id = line.match(/<kanji id="(?:kvg:)?kanji_([0-9a-f]+)"/)?.[1];
    if (id) w.drawing = { literal: String.fromCodePoint(parseInt(id, 16)), paths: [] };
    const path = line.match(/<path\b.*?\sd="([^"]+)"/)?.[1];
    if (path) w.drawing.paths.push(path);
    if (line.includes("</kanji>")) w.strokes();
  },

  // "海": ["汁","母","毋","乞"],
  parts(line, w) {
    const m = line.match(/^\s*"(.)": ?(\[[^\]]*\])/u);
    if (m) w.parts(m[1], JSON.parse(m[2]));
  },

  // word, reading, accents: "0" or "1,2" or "(名)0,(副)1"
  pitch(line, w) {
    const [word, reading, accents] = line.trim().split("\t");
    const numbers = [...new Set(accents?.match(/\d+/g)?.map(Number))];
    if (word && numbers.length) w.pitch(word, toHiragana(reading || word), numbers);
  },

  jlpt(line, w) {
    const id = line.match(/^(\d+),/)?.[1];
    if (id && !w.levels.has(id)) w.levels.set(id, w.level);
  },

  jmdict(line, w) {
    if (line.startsWith('"tags":')) w.tags = JSON.parse(line.slice(7, line.lastIndexOf("}") + 1));
    if (!line.startsWith('{"id":')) return;
    const e = JSON.parse(trimRecord(line));
    const meant = e.sense.filter((s: any) => s.gloss.some((g: any) => g.text));
    const senses: string[] = meant.map((s: any) => s.gloss.map((g: any) => g.text).join("; "));
    const labels: string[] = meant.map((s: any) => jmdictLabel(s, w.tags));
    if (!senses.length) return;
    const examples: Example[] = e.sense.flatMap((s: any) => s.examples ?? []).map((x: any) => ({
      text: x.sentences.find((s: any) => s.lang === "jpn")?.text ?? "",
      en: x.sentences.find((s: any) => s.lang === "eng")?.text,
    })).filter((x: Example) => x.text);
    const usuallyKana = e.sense[0].misc?.includes("uk");
    const bonus = Math.min(examples.length, 9) / 10;
    const forms: NewEntry["forms"] = [];
    // Decides between common readings of the same kanji: 得る is える before うる, 風 is かぜ before ふう
    const { partOfSpeech: pos } = e.sense[0];
    const lessLikely = (pos.every((p: string) => /^(suf|pref|ctr|n-suf|n-pref|v[24].*)$/.test(p)) || /^v[24]/.test(pos[0]) ? 1 : 0)
      + (usuallyKana ? 0.5 : 0) - 0.2 * (w.levels.get(e.id) ?? 0);
    e.kanji.forEach((k: any, i: number) => {
      const reading = e.kana.find((r: any) => r.appliesToKanji.some((a: string) => a === "*" || a === k.text)) ?? e.kana[0];
      const unusual = k.tags.some((t: string) => ["sK", "rK", "iK", "oK"].includes(t));
      forms.push({ form: k.text, reading: reading?.text ?? null, rank: (k.common ? 0 : 20) + (unusual ? 10 : 0) + Math.min(i, 5) - bonus
        + (k.common ? lessLikely : 0) - (USUAL_READING[k.text] === reading?.text ? 3 : 0) });
    });
    e.kana.forEach((k: any, i: number) => {
      forms.push({ form: k.text, reading: k.text, rank: (k.common ? 0 : 20) + (e.kanji.length && !usuallyKana ? 6 : 0) + Math.min(i, 5) - bonus });
    });
    const kinds = conjugationKinds(e.sense.flatMap((s: any) => s.partOfSpeech));
    for (const [wordClass, kind] of kinds) {
      for (const f of forms) {
        const readings = f.form === f.reading ? [f.form] : e.kana.filter((r: any) => r.appliesToKanji.some((a: string) => a === "*" || a === f.form)).map((r: any) => r.text);
        for (const reading of readings) w.conjugation(f.form, reading, wordClass, kind, f.rank);
      }
    }
    const main = usuallyKana ? e.kana[0] : (e.kanji[0] ?? e.kana[0]);
    w.entry({
      word: main.text,
      wordClass: jmdictClass(e.sense[0].partOfSpeech),
      common: [...e.kanji, ...e.kana].some((k: any) => k.common),
      senses, labels, examples, forms,
      jlpt: w.levels.get(e.id),
    });
    for (const kind of ["related", "antonym"] as const) {
      // ["下手", "へた・1", 1]: a word, sometimes its reading, sometimes which meaning
      const links = e.sense.flatMap((s: any) => s[kind] ?? []).map((x: any[]) => x.filter((p) => typeof p === "string").map((p) => p.replace(/・\d+$/, "")));
      for (const [word, reading] of new Map<string, string[]>(links.map((l: string[]) => [l.join(), l])).values()) w.link(kind, word, reading ?? null);
    }
    for (const k of e.kanji.filter((k: any) => k.common)) {
      const readings: string[] = e.kana.filter((r: any) => r.common && r.appliesToKanji.some((a: string) => a === "*" || a === k.text)).map((r: any) => r.text);
      const distinct = readings.filter((r, i) => readings.findIndex((x) => toHiragana(x) === toHiragana(r)) === i);
      if (distinct.length > 1) w.readings(k.text, distinct);
    }
  },

  names(line, w) {
    if (!line.startsWith('{"id":')) return;
    const e = JSON.parse(trimRecord(line));
    const meaning = e.translation.flatMap((t: any) => t.translation).filter((t: any) => t.lang === "eng").map((t: any) => t.text).slice(0, 4).join("; ");
    if (!meaning) return;
    const kinds = [...new Set<string>(e.translation.flatMap((t: any) => t.type))];
    w.entries++;
    for (const { text } of e.kanji.length ? e.kanji : e.kana) {
      for (const r of e.kanji.length ? e.kana.filter((r: any) => r.appliesToKanji.some((a: string) => a === "*" || a === text)) : [{ text }]) w.name(text, r.text, kinds, meaning);
    }
  },

  kanjidic(line, w) {
    if (!line.startsWith('{"literal":')) return;
    const k = JSON.parse(trimRecord(line));
    const groups = k.readingMeaning?.groups ?? [];
    const meanings = groups.flatMap((g: any) => g.meanings).filter((m: any) => m.lang === "en").map((m: any) => m.value);
    const readings = groups.flatMap((g: any) => g.readings).filter((r: any) => r.type.startsWith("ja_")).map((r: any) => r.value);
    if (meanings.length) w.kanji(k.literal, k.misc.grade ?? null, meanings.slice(0, 8), [...new Set<string>(readings)].slice(0, 12), k.misc.strokeCounts?.[0] ?? null);
  },

  cedict(line, w) {
    const m = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/);
    if (!m) return;
    const [, traditional, simplified, pinyin, defs] = m;
    const senses = defs.split("/").filter((d) => d && !d.startsWith("CL:"));
    if (!senses.length) return;
    const reading = pinyin.split(" ").map(toneMark).join(" ");
    // Names and bound or literary uses are rarely the meaning someone is looking for
    const rank = /^[A-Z]/.test(pinyin) || /^(surname|variant of|old variant|archaic|used in)/.test(senses[0]) ? 10
      : /^\((bound form|literary|archaic|old)/.test(senses[0]) ? 5 : 0;
    w.entry({
      word: simplified,
      wordClass: senses[0].startsWith("to ") ? "verb" : "other",
      senses,
      forms: [...new Set([simplified, traditional])].map((form) => ({ form, rank, reading })),
    });
  },

  wiktionary(line, w) {
    if (!line.startsWith("{")) return;
    const e = JSON.parse(line);
    const place = w.language === "German" && isPlace(e);
    if (!e.word || (["name", "character", "symbol", "romanization"].includes(e.pos) && !place)) return;
    const word = plainForm(e.word);
    const senses: string[] = [];
    const labels: string[] = [];
    const examples: Example[] = [];
    let dated = true;
    const isGerman = w.language === "German";
    let isPronoun = false; // mich, dem, seine
    for (const s of e.senses ?? []) {
      const base = s.form_of?.[0]?.word;
      if (base) {
        w.inflection(word, plainForm(base));
        // These differ in meaning from the word they come from: siswi is a female siswa
        const meaning = isGerman && base !== word ? formMeaning(e.pos, s.glosses?.at(-1) ?? "", base) : null;
        if (meaning && !senses.includes(meaning)) {
          senses.push(meaning);
          labels.push("");
          dated = false;
          isPronoun ||= e.pos !== "noun";
        }
        if (w.language !== "Indonesian" || !/^(female|feminine|equative|superlative)/.test(s.glosses?.at(-1) ?? "")) continue;
      }
      const gloss = s.glosses?.at(-1);
      if (!gloss) continue;
      const other = isGerman ? onlyAnother(gloss) : null;
      if (other) {
        if (other.toLowerCase() !== word.toLowerCase()) w.inflection(word, plainForm(other));
        continue;
      }
      senses.push(gloss);
      const label = wiktionaryLabel(s);
      labels.push(isGerman && /infinitive/.test(label) ? "" : label);
      if (!s.tags?.some((t: string) => ["archaic", "obsolete", "dated", "rare"].includes(t))) dated = false;
      for (const x of s.examples ?? []) {
        if (x.text && x.text.length < 160) examples.push({ text: x.text, en: x.english ?? x.translation });
      }
    }
    if (!senses.length) return;
    if (w.language === "Indonesian" && PLAIN_MEANING[word] && (USUAL_CLASS[word] ?? e.pos) === e.pos) {
      senses.unshift(PLAIN_MEANING[word]);
      labels.unshift("");
    }
    const plain = isGerman && plainMeaning(word, e.pos);
    if (plain) {
      senses.unshift(plain);
      labels.unshift("");
    }
    let romanized: string | undefined;
    const listed = new Set<string>(); // German tables repeat the same form for every case
    for (const f of e.forms ?? []) {
      const tags: string[] = f.tags ?? [];
      if (isGerman) {
        if (listed.has(f.form) || (e.pos === "pron" && PERSONAL.has(word))) continue;
        listed.add(f.form);
        // aufstehen: er steht auf
        const apart = f.form?.match(/^[^\s]+ ([^\s]+)$/)?.[1];
        if (e.pos === "verb" && apart && apart.length > 1 && word.startsWith(apart)) w.inflection(f.form, word);
        if (e.pos === "adj" && /^am [^\s]+$/.test(f.form ?? "")) w.inflection(f.form, word); // am besten
      }
      if (tags.includes("romanization")) romanized ??= f.form;
      else if (f.form && !/[\s-]/.test(f.form) && !tags.some((t) => ["table-tags", "inflection-template", "class"].includes(t)))
        w.inflection(plainForm(f.form), word);
    }
    const ipa = e.sounds?.find((s: any) => s.ipa)?.ipa ?? null;
    const reading = romanized ?? ((isGerman && [withArticle(e), ipa].filter(Boolean).join(" · ")) || ipa);
    const wordClass = ({ noun: "noun", name: "noun", verb: "verb", adj: "adjective", adv: "adverb", phrase: "expression", proverb: "expression", intj: "expression" } as Record<string, string>)[e.pos] ?? "other";
    w.entry({ word, wordClass, senses, labels, examples, forms: [{ form: word, reading, rank: (dated ? 20 : 0) + (w.language === "Indonesian" ? indonesianRank(word, e.pos, senses) : isGerman ? (isPronoun ? (e.pos === "article" ? -4 : -3) : germanRank(word, e.pos, senses) + (place || senses.every((s) => pointsTo(s)) ? 5 : 0)) : 0) }] });
  },
};

// Entries that only point at another word come after the ones with a meaning of their own
const indonesianRank = (word: string, pos: string, senses: string[]) => (USUAL_CLASS[word] === pos ? -3 : 0) + (senses.every((s) => pointsTo(s)) ? 5 : 0);

// Records are array items: "{…},", or "{…}]" for the last one
const trimRecord = (line: string) => line.slice(0, line.lastIndexOf("}") + 1);

// Labels that describe grammar rather than when a word is used
const GRAMMAR_LABEL = /^((usually |often |chiefly |sometimes |now )?(in|)?transitive|(usually |often |chiefly |sometimes )?(un)?countable|countable and uncountable|ambitransitive|ditransitive|ergative|copulative|auxiliary|(usually )?not comparable|comparable|attributive|reflexive|etc\.?)$/;

// "(uncountable, Buddhism) Cravings" → "Buddhism". Wiktionary gives each meaning with and without its labels.
function wiktionaryLabel(sense: any): string {
  const labels = (sense.raw_glosses ?? []).flatMap((raw: string, i: number) => {
    const gloss = sense.glosses?.[i];
    const label = gloss && raw.endsWith(gloss) ? raw.slice(0, -gloss.length).trim().match(/^\((.+)\):?$/)?.[1] : null;
    return label ? label.replace(/\)\s*\(/g, ", ").split(/, (?![^(]*\))/) : [];
  });
  const text = [...new Set<string>(labels)].filter((l) => !GRAMMAR_LABEL.test(l)).join(", ");
  return text.length <= 80 ? text : "";
}

const JMDICT_LABELS: Record<string, string> = {
  hon: "respectful", hum: "humble", pol: "polite", form: "formal", col: "colloquial", fam: "familiar", sl: "slang", "net-sl": "Internet slang", "m-sl": "manga slang",
  vulg: "vulgar", derog: "derogatory", sens: "sensitive", euph: "euphemism", joc: "humorous", chn: "children's language", fem: "female language", male: "male language",
  arch: "archaic", obs: "obsolete", dated: "dated", hist: "historical", rare: "rare", poet: "poetic", abbr: "abbreviation", id: "idiom", proverb: "proverb",
  yoji: "four-character idiom", "on-mim": "sound word",
};

// Politeness and style, then the dialect and the subject: "slang, Kansai dialect", "computing"
function jmdictLabel(sense: any, tags: Record<string, string>): string {
  const subject = (code: string) => (tags[code] ?? "").replace(/,.*/, "").replace(/-ben$/, " dialect");
  return [...(sense.misc ?? []).map((m: string) => JMDICT_LABELS[m]), ...(sense.dialect ?? []).map(subject), ...(sense.field ?? []).map(subject)].filter(Boolean).join(", ");
}

// Russian headwords mark stress with a combining accent that nobody types
const plainForm = (s: string) => s.replace(/(?<=[\u0400-\u04FF])\u0301/g, "");

// Everyday readings that the hints in JMdict and the JLPT lists don't bring out
const USUAL_READING: Record<string, string> = {
  一月: "いちがつ", 一行: "いっこう", 主: "おも", 人前: "ひとまえ", 側: "がわ", 品: "しな", 寒気: "さむけ", 市: "し", 抱く: "だく", 捲る: "めくる",
  擦る: "こする", 早々: "そうそう", 札: "さつ", 柄: "がら", 相対: "そうたい", 綿: "わた", 罰: "ばつ", 裏面: "りめん", 金: "かね", 雛: "ひな",
  園: "えん", 未: "み", 毎: "まい",
};

const KINDS: Record<string, Kind> = {
  v1: "ichidan", "v1-s": "ichidan", "v5k-s": "iku", "v5u-s": "tou", v5aru: "honorific", "v5r-i": "aru", vk: "kuru", "vs-i": "suru",
  "adj-i": "i", "adj-ix": "ii", "adj-na": "na",
};

// JMdict's word types → how the word conjugates as a verb, as an adjective and as a noun with する ("" when Kotoba has no table for it)
function conjugationKinds(pos: string[]): [string, Kind | ""][] {
  const kind = (p: string) => KINDS[p] ?? (/^v5[a-z]$/.test(p) ? "godan" : "");
  const pick = (wordClass: string, tags: string[]): [string, Kind | ""][] => (tags.length ? [[wordClass, tags.map(kind).find(Boolean) ?? ""]] : []);
  return [
    ...pick("verb", pos.filter((p) => /^(v\d|vk|vz|vn|vr|vs-|v-)/.test(p))),
    ...pick("adjective", pos.filter((p) => p.startsWith("adj-"))),
    ...(pos.includes("vs") ? [["noun", "suru"] as [string, Kind]] : []),
  ];
}

function jmdictClass(pos: string[]): string {
  for (const p of pos) {
    if (/^(v\d|vk|vz|vn|vr|vs-|vi$|vt$|v-)/.test(p)) return "verb";
    if (/^adj-/.test(p) && p !== "adj-no") return "adjective";
    if (/^adv/.test(p)) return "adverb";
    if (p === "exp" || p === "int") return "expression";
    if (/^(n$|n-|pn$)/.test(p)) return "noun";
  }
  return "other";
}

// "hao3" → "hǎo"
export function toneMark(syllable: string): string {
  const m = syllable.replace(/u:/g, "ü").replace(/U:/g, "Ü").match(/^([a-zü]+)([1-5])$/i);
  if (!m) return syllable;
  const [, s, tone] = m;
  if (tone === "5") return s;
  const at = /[ae]/i.test(s) ? s.search(/[ae]/i) : /ou/i.test(s) ? s.search(/o/i) : s.search(/[aeiouü](?!.*[aeiouü])/i);
  if (at < 0) return s;
  const mark = ["\u0304", "\u0301", "\u030C", "\u0300"][Number(tone) - 1];
  return (s.slice(0, at + 1) + mark + s.slice(at + 1)).normalize("NFC");
}
