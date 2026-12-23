// Keeps extra copies in a folder the user chooses, such as a cloud folder or another drive.
// They have the same format as "Download backup", so they hold no password and any computer can restore them.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { exportAll } from "./backup";
import { BACKUP_DIR } from "./db";

const KEEP = 20;
const LATE = 7 * 86400_000;
const OURS = /^kotoba-auto-\d{4}-\d\d-\d\d\.json$/; // the only files ever removed
// Belongs to this computer, so it is kept beside the backups instead of in the database, which can be restored elsewhere
const CONFIG = join(BACKUP_DIR, "second-folder.json");
type Config = { folder: string; since: number; saved: number | null; digest: string };

function read(): Config | null {
  try { return JSON.parse(readFileSync(CONFIG, "utf8")); } catch { return null; }
}
function write(config: Config | null) {
  if (!config && !existsSync(CONFIG)) return;
  mkdirSync(BACKUP_DIR, { recursive: true });
  writeFileSync(CONFIG, JSON.stringify(config));
}

let error = "";
const explain = (e: any) => ({
  ENOSPC: "There isn't enough space left in that folder",
  EACCES: "Kotoba isn't allowed to write in that folder", EPERM: "Kotoba isn't allowed to write in that folder", EROFS: "That folder is read-only",
}[e?.code as string] ?? e?.message ?? "The copy couldn't be saved");

// One file a day, brought up to date while Kotoba is running
async function copy(config: Config, now: Date) {
  if (!(await stat(config.folder).catch(() => null))?.isDirectory()) throw new Error("Can't find the folder. Is the drive connected?");
  const data = await exportAll();
  const digest = createHash("sha256").update(JSON.stringify(data.tables)).digest("hex");
  const files = (await readdir(config.folder)).filter((f) => OURS.test(f)).sort();
  if (digest !== config.digest || !files.length) {
    const path = join(config.folder, `kotoba-auto-${now.toLocaleDateString("sv")}.json`);
    const text = JSON.stringify(data);
    // Written beside the old copy first, so a drive pulled out halfway never leaves a broken one
    await writeFile(`${path}.part`, text);
    if ((await readFile(`${path}.part`, "utf8")) !== text) throw new Error("The copy didn't save correctly");
    await rename(`${path}.part`, path);
    const all = (await readdir(config.folder)).filter((f) => OURS.test(f)).sort();
    for (const old of all.slice(0, -KEEP)) await rm(join(config.folder, old)).catch(() => {});
  }
  write({ ...config, saved: now.getTime(), digest });
}

let queue: Promise<unknown> = Promise.resolve();
// Returns false when it failed; the reason is in secondBackup()
export function saveSecondBackup(now = new Date()): Promise<boolean> {
  const run = queue.then(async () => {
    const config = read();
    if (!config) return true;
    try { await copy(config, now); error = ""; return true; }
    catch (e) { error = explain(e); return false; }
  });
  queue = run;
  return run;
}

export function secondBackup(now = Date.now()) {
  const config = read();
  if (!config) return { folder: null, saved: null, error: "", late: false };
  return { folder: config.folder, saved: config.saved, error, late: now - (config.saved ?? config.since) > LATE };
}

export async function chooseSecondFolder(input: string | null) {
  await queue;
  if (input === null) { write(null); error = ""; return; }
  const text = input.trim().replace(/^"(.*)"$/, "$1"); // Windows' "Copy as path" adds quotes
  if (!isAbsolute(text) || (process.platform === "win32" && !/^([a-z]:[\\/]|\\\\)/i.test(text))) throw new Error("Enter the folder's full path, such as D:\\Kotoba backups");
  const folder = resolve(text);
  const inside = relative(BACKUP_DIR, folder);
  if (!inside || (!inside.startsWith("..") && !isAbsolute(inside))) throw new Error("Kotoba already saves copies there. Choose a different folder.");
  const found = await stat(folder).catch(() => null);
  if (found && !found.isDirectory()) throw new Error("That's a file, not a folder");
  if (!found) {
    if (!(await stat(dirname(folder)).catch(() => null))?.isDirectory()) throw new Error(`Can't find ${dirname(folder)}`);
    await mkdir(folder).catch((e) => { throw new Error(explain(e)); });
  }
  const before = read();
  write({ folder, since: Date.now(), saved: null, digest: "" });
  if (!(await saveSecondBackup())) {
    const reason = error;
    write(before); error = ""; // keep the folder that worked
    throw new Error(reason);
  }
}

// A folder on this computer that is copied to the cloud
export function suggestedFolder(): string | null {
  const cloud = process.env.OneDrive;
  return cloud && existsSync(cloud) ? join(cloud, "Kotoba backups") : null;
}
