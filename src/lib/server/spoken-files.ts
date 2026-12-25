// Spoken words of the public preview, kept in files: each is only made or fetched once, however many visitors play it.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DICT_DB_PATH } from "./dict-db";

const MOST = 5000; // in each folder: about 250 MB of WAV, or 50 MB of MP3
const underway = new Map<string, Promise<ArrayBuffer | null>>();

async function find(folder: string, path: string, make: () => Promise<ArrayBuffer | null>): Promise<ArrayBuffer | null> {
  const kept = await readFile(path).catch(() => null);
  if (kept) return new Uint8Array(kept).buffer;
  const audio = await make();
  if (!audio) return null;
  try {
    await mkdir(folder, { recursive: true });
    const part = `${path}.${randomUUID()}`;
    if ((await readdir(folder)).length < MOST) await writeFile(part, new Uint8Array(audio)).then(() => rename(part, path));
  } catch (e: any) { console.error("[voice] could not keep a word:", e.message); } // it can still be heard
  return audio;
}

export function onceForAll(kind: "wav" | "mp3", key: string, make: () => Promise<ArrayBuffer | null>): Promise<ArrayBuffer | null> {
  const folder = join(dirname(DICT_DB_PATH), "speech", kind), path = join(folder, `${createHash("sha256").update(key).digest("hex")}.${kind}`);
  const running = underway.get(path) ?? find(folder, path, make).finally(() => underway.delete(path));
  underway.set(path, running);
  return running;
}
