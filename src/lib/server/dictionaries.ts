// Installable dictionary add-ons. Data lives in its own SQLite file so it can be
// removed or rebuilt without touching decks and review history.
import type { Transaction } from "@libsql/client";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { readFile, rm, statfs } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough, Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { LANGUAGES } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { DICT_DB_PATH, getDictDB } from "./dict-db";
import { PackWriter } from "./pack-writer";
import type { Pack, Source } from "./packs";
import { PREVIEW } from "./preview";
import { PUBLIC } from "./user";
import { easiest, sentencePairs } from "./sentences";
import { unzip } from "./unzip";
import { wiktionary } from "./wiktionary";

// Every language lists its own in src/lib/languages
export const PACKS = LANGUAGES.flatMap((l) => rules(l).packs);

const REMIND_AFTER = 90 * 86400;
const LARGE = 200; // MB; only updated automatically when that is allowed separately
// A link to one fixed revision or dated release always gives the same file
const isFixed = (s: Source) => "url" in s && /\/(?:[0-9a-f]{40}|v\d{4}-\d{2}-\d{2})\//.test(s.url);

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
  }).filter((p) => (!PREVIEW || p.installed) && !(PUBLIC && p.personal));
}

export async function installedLanguages(): Promise<string[]> {
  const extras = PACKS.filter((p) => p.extra).map((p) => p.id);
  const { rows } = await (await getDictDB()).execute("SELECT id, language FROM packs");
  return [...new Set(rows.filter((r) => !extras.includes(String(r.id))).map((r) => String(r.language)))];
}

const TABLES = ["entries", "forms", "inflections", "kanji", "pitch", "conjugations", "readings", "strokes", "parts", "synonyms", "contrasts", "links", "names", "explanations", "levels", "sentences", "sentence_words"];

// In small steps, so Kotobako keeps answering while a large dictionary is cleared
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
  if (PUBLIC && pack.personal) throw new Error("This list may not be passed on, so it can only be used on your own computer");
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
      const path = join(tmpdir(), `kotobako-${randomUUID()}.gz`);
      files.push({ ...source, path });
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
    const res = await fetch(source.url, { method: "HEAD", headers: { "User-Agent": "kotobako" }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    const version = res?.ok ? (res.headers.get("last-modified") ?? res.headers.get("etag")) : null;
    return { url: source.url, version: version ?? undefined };
  }
  const res = await fetch(`https://api.github.com/repos/${source.repo}/releases/latest`, {
    headers: { "User-Agent": "kotobako" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Could not find the latest dictionary release (${res.status})`);
  const asset = (await res.json()).assets?.find((a: any) => source.asset.test(a.name));
  if (!asset) throw new Error("The latest dictionary release has no matching file");
  return { url: asset.browser_download_url, sha256: asset.digest?.match(/^sha256:(.+)$/)?.[1], version: asset.browser_download_url };
}

async function download({ url, sha256 }: Found, path: string, onProgress: Progress) {
  const res = await fetch(url, { headers: { "User-Agent": "kotobako" } });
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

type SourceFile = { format: string; path: string; level?: number; encoding?: string; zip?: string[] };

// Replaces the pack in one transaction, so a failed import leaves the old data intact.
export async function importPack(
  id: string,
  files: SourceFile[],
  onEntries: (n: number) => void = () => {},
  least = 0,
) {
  const pack = PACKS.find((p) => p.id === id);
  if (!pack) throw new Error("Unknown dictionary");
  const { parsers = {}, textFiles = [] } = rules(pack.language);
  const db = await getDictDB();
  const tx = await db.transaction("write");
  let entries = 0;
  try {
    await clearPack(tx, id);
    const maxId = (await tx.execute("SELECT COALESCE(MAX(id),0) n FROM entries")).rows[0].n;
    const w = new PackWriter(tx, pack, Number(maxId), onEntries);
    w.lastSentence = Number((await tx.execute("SELECT COALESCE(MAX(id),0) n FROM sentences")).rows[0].n);
    const parserOf = (format: string) => parsers[format] ?? (format === "sentences" ? sentencePairs : wiktionary);
    for (const { format, path, level, encoding, zip } of files) {
      w.level = level ?? 0;
      w.line = 0;
      const read = (line: string) => { w.line++; parse(line, w); };
      if (zip) {
        const [first, ...others] = unzip(await readFile(path), zip).map((file) => new TextDecoder(encoding).decode(file).split("\n"));
        for (const [i, line] of first.entries()) {
          parserOf(format)([line, ...others.map((o) => o[i] ?? "")].join("\t"), w);
          if (w.pending >= 5000) await w.flush();
        }
        continue;
      }
      const gunzip = textFiles.includes(format) ? new PassThrough() : createGunzip();
      const parse = parserOf(format);
      createReadStream(path).on("error", (e) => gunzip.destroy(e)).pipe(gunzip);
      const text = new TextDecoder(encoding);
      let rest = "";
      // Iterating the stream directly (not via readline) makes a corrupt file throw here
      for await (const chunk of gunzip) {
        const lines = (rest + text.decode(chunk, { stream: true })).split("\n");
        rest = lines.pop()!;
        lines.forEach(read);
        if (w.pending >= 5000) await w.flush();
      }
      rest += text.decode();
      if (rest) read(rest);
    }
    for await (const { text, en, words } of easiest(w.pairs, pack.language)) {
      w.sentence(text, en, words);
      if (w.pending >= 5000) await w.flush();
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
