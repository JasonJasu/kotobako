// Accounts for a Kotobako that several people use over the internet: who they are, where they are signed in, and when they signed in.
// This file never holds cards. Those are in users/<id>/kotobako.db, one file for each person.
import { createClient, type Client, type InValue } from "@libsql/client";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type { RequestEvent } from "@sveltejs/kit";
import { closeUser, DATA_DIR, dailyBackup, getDB, LIMIT, openUser, userFolder } from "./db";
import { matchFirstDeck } from "./first-deck";
import { asUser } from "./user";

const COOKIE = "kotobako_account";
const DAY = 86400;
const SESSION_DAYS = 90;
const HISTORY_DAYS = 90;
const INVITE_DAYS = 14;
const RESET_DAYS = 1;
const KEEP_BACKUPS = 7;
export const SHORTEST = 10; // characters in a password

export type User = { id: string; email: string; admin: boolean; session: string };
type Visit = Pick<RequestEvent, "getClientAddress" | "request" | "cookies">;

const now = () => Math.floor(Date.now() / 1000);
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const signUpOpen = () => /^open$/i.test(process.env.KOTOBAKO_SIGNUP ?? "");
// Only for people without an invitation: how many accounts there may be, and how many may be made in an hour
const maxAccounts = () => { const n = Number(process.env.KOTOBAKO_MAX_ACCOUNTS || NaN); return Number.isInteger(n) && n >= 0 ? n : 50; };
const EACH_HOUR = 10;

// A message the person may read. Anything else that goes wrong is only written to the log.
export class Refused extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

// ── The file ────────────────────────────────────────────────────────────

const TABLES = [
  `CREATE TABLE users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0,
    disabled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
  )`,
  // Only the hash of a token is kept, so this file alone lets nobody in
  `CREATE TABLE sessions (
    id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL,
    expires INTEGER NOT NULL, address TEXT NOT NULL, agent TEXT NOT NULL
  )`,
  "CREATE INDEX sessions_by_user ON sessions(user_id)",
  `CREATE TABLE logins (
    id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, at INTEGER NOT NULL, ok INTEGER NOT NULL, address TEXT NOT NULL, agent TEXT NOT NULL
  )`,
  "CREATE INDEX logins_by_user ON logins(user_id, at)",
  // Invitations, and links to choose a new password. Each works once.
  `CREATE TABLE links (
    id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, user_id TEXT, admin INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, expires INTEGER NOT NULL
  )`,
];
// Each entry upgrades the file by one version. Only ever append to this list.
const MIGRATIONS: string[][] = [TABLES];

let opening: Promise<Client> | null = null;
export function accountsDB(): Promise<Client> {
  opening ??= open().catch((e) => { opening = null; throw e; });
  return opening;
}
async function open() {
  mkdirSync(DATA_DIR, { recursive: true });
  const db = createClient({ url: `file:${join(DATA_DIR, "accounts.db")}` });
  const version = Number((await db.execute("PRAGMA user_version")).rows[0].user_version);
  if (version > MIGRATIONS.length) throw new Error("accounts.db was made by a newer version of Kotobako");
  for (let v = version; v < MIGRATIONS.length; v++) await db.batch([...MIGRATIONS[v], `PRAGMA user_version=${v + 1}`], "write");
  return db;
}
const run = async (sql: string, ...args: InValue[]) => (await accountsDB()).execute({ sql, args });

// ── Passwords ───────────────────────────────────────────────────────────

const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 2 ** 20 };
// This is slow on purpose, so only two are worked out at once, and few may wait
const WAITING = 20;
let working = 0;
const waiting: (() => void)[] = [];
async function derive(password: string, salt: string): Promise<Buffer> {
  if (working >= 2) {
    if (waiting.length >= WAITING) throw new Refused("Many people are logging in right now. Try again in a moment.", 503);
    await new Promise<void>((r) => waiting.push(r)); // whoever is done passes the place on
  } else working++;
  try {
    return await new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, 32, COST, (e, key) => (e ? reject(e) : resolve(key))));
  } finally {
    const next = waiting.shift();
    if (next) next(); else working--;
  }
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt)).toString("hex")}`;
}
async function matches(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await derive(password, salt), Buffer.from(hash, "hex"));
}
const NOBODY = `${"0".repeat(32)}:${"0".repeat(64)}`; // compared with when there is no such account, so that takes as long

function checkNew(password: string) {
  if (password.length < SHORTEST) throw new Refused(`Use at least ${SHORTEST} characters for the password`);
  if (password.length > 200) throw new Refused("Use at most 200 characters for the password");
}

// ── Slowing down guessing ───────────────────────────────────────────────

const tries = new Map<string, { count: number; until: number; last: number }>();
// Counted before the password is checked, so asking many times at once doesn't help
function attempt(key: string, free: number) {
  if (tries.size > 10_000) for (const [k, t] of tries) if (now() - t.last > 3600) tries.delete(k);
  const seen = tries.get(key), t = seen && now() - seen.last < 3600 ? seen : { count: 0, until: 0, last: 0 };
  if (t.until > now()) throw new Refused(`Too many tries. Wait ${t.until - now()} seconds.`, 429);
  t.count++;
  t.last = now();
  t.until = t.count >= free ? now() + 30 * 2 ** Math.min(t.count - free, 5) : 0;
  tries.set(key, t);
}

// One home has a whole range of the long addresses
const networkOf = (address: string) => (address.includes(":") && !address.startsWith("::ffff:") ? address.split(":").slice(0, 4).join(":") : address);

function place(event: Visit): { address: string; network: string; agent: string } {
  let address = "";
  try { address = event.getClientAddress(); } catch { /* it didn't come through the proxy that names the visitor */ }
  return { address, network: networkOf(address), agent: (event.request.headers.get("user-agent") ?? "").slice(0, 300) };
}

// ── Signing in and out ──────────────────────────────────────────────────

const cleanEmail = (email: string) => email.trim().toLowerCase();

async function startSession(event: Visit, user: string) {
  const token = randomBytes(32).toString("hex"), { address, agent } = place(event), at = now();
  await (await accountsDB()).batch([
    { sql: "INSERT INTO sessions (id, hash, user_id, created_at, seen_at, expires, address, agent) VALUES (?,?,?,?,?,?,?,?)", args: [randomUUID(), sha256(token), user, at, at, at + SESSION_DAYS * DAY, address, agent] },
    { sql: "INSERT INTO logins (user_id, at, ok, address, agent) VALUES (?,?,1,?,?)", args: [user, at, address, agent] },
  ], "write");
  event.cookies.set(COOKIE, token, {
    path: "/", httpOnly: true, sameSite: "lax", maxAge: SESSION_DAYS * DAY, // lax: links from elsewhere open signed in; isCrossSite() stops changes
    secure: event.request.headers.get("x-forwarded-proto") === "https",
  });
}

export async function logIn(event: Visit, typed: string, password: string) {
  const email = cleanEmail(typed), { address, network, agent } = place(event);
  const wrong = new Refused("Wrong email or password", 401);
  if (email.length > 254 || password.length > 200) throw wrong;
  attempt(`address ${network}`, 10);
  const user = (await run("SELECT id, password, disabled FROM users WHERE email=?", email)).rows[0];
  // Where someone has logged in before is counted apart, so a stranger who keeps guessing doesn't lock them out
  const before = user ? (await run("SELECT DISTINCT address FROM logins WHERE user_id=? AND ok=1", user.id)).rows : [];
  const key = network && before.some((l) => networkOf(String(l.address)) === network) ? `email ${email} ${network}` : `email ${email}`;
  attempt(key, 10);
  const ok = await matches(password, user ? String(user.password) : NOBODY);
  if (!user) throw wrong;
  if (!ok || user.disabled) {
    await run("INSERT INTO logins (user_id, at, ok, address, agent) VALUES (?,?,0,?,?)", user.id, now(), address, agent);
    throw ok ? new Refused("This account is turned off. Ask whoever runs this Kotobako.", 403) : wrong;
  }
  tries.delete(`address ${network}`);
  tries.delete(key);
  await startSession(event, String(user.id));
}

// Whoever the cookie belongs to, or null
export async function signedIn(event: Visit): Promise<User | null> {
  const token = event.cookies.get(COOKIE);
  if (!token) return null;
  const row = (await run(`SELECT s.id session, s.seen_at, u.id, u.email, u.admin FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.hash=? AND s.expires>? AND u.disabled=0`, sha256(token), now())).rows[0];
  if (!row) return null;
  if (now() - Number(row.seen_at) > 300) {
    const { address, agent } = place(event);
    await run("UPDATE sessions SET seen_at=?, address=?, agent=? WHERE id=?", now(), address, agent, row.session);
  }
  return { id: String(row.id), email: String(row.email), admin: !!row.admin, session: String(row.session) };
}

// Someone who was signed in, though it may have ended
export const wasSignedIn = (event: Pick<Visit, "cookies">) => !!event.cookies.get(COOKIE);
export const forget = (event: Pick<Visit, "cookies">) => event.cookies.delete(COOKIE, { path: "/" });

export async function logOut(event: Visit, user: User) {
  await run("DELETE FROM sessions WHERE id=?", user.session);
  event.cookies.delete(COOKIE, { path: "/" });
}

// ── Links that work once ────────────────────────────────────────────────

async function makeLink(kind: "invite" | "reset", days: number, { user = null as string | null, admin = false, note = "" } = {}): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await run("INSERT INTO links (id, hash, kind, user_id, admin, note, created_at, expires) VALUES (?,?,?,?,?,?,?,?)",
    randomUUID(), sha256(token), kind, user, Number(admin), note.trim().slice(0, 100), now(), now() + days * DAY);
  return token;
}
export const invite = (note = "") => makeLink("invite", INVITE_DAYS, { note });
export async function resetLink(user: string): Promise<string> {
  if (!(await run("SELECT 1 FROM users WHERE id=?", user)).rows.length) throw new Refused("Account not found", 404);
  await run("DELETE FROM links WHERE kind='reset' AND user_id=?", user);
  return makeLink("reset", RESET_DAYS, { user });
}
export const invites = async () => (await run("SELECT id, note, created_at, expires FROM links WHERE kind='invite' AND admin=0 AND expires>? ORDER BY created_at DESC", now())).rows;
export const removeInvite = (id: string) => run("DELETE FROM links WHERE id=? AND kind='invite'", id);

// Why nobody can sign up without an invitation at the moment, or null
async function noRoom(): Promise<string | null> {
  const { all, recent } = (await run("SELECT COUNT(*) \"all\", COALESCE(SUM(created_at>?), 0) recent FROM users", now() - 3600)).rows[0];
  if (Number(all) >= maxAccounts()) return "There is no room for more accounts at the moment";
  return Number(recent) >= EACH_HOUR ? "Many people are signing up at the moment. Try again in an hour." : null;
}
export const signUpState = async () => ({ open: signUpOpen(), full: signUpOpen() ? await noRoom() : null });

export async function signUp(event: Visit, typed: string, password: string, token: string) {
  const email = cleanEmail(typed);
  attempt(`signup ${place(event).network}`, 20);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refused("Enter your email address");
  checkNew(password);
  const expired = new Refused("This invitation doesn't work any more. Ask for a new one.", 403), hash = sha256(token);
  // Checked before the slow part, and once more when it is used up
  const valid = (await run("SELECT 1 FROM links WHERE hash=? AND kind='invite' AND expires>?", hash, now())).rows.length > 0;
  if (!valid && !(signUpOpen() && !token)) throw expired;
  const full = valid ? null : await noRoom();
  if (full) throw new Refused(full, 503);
  const id = randomUUID(), hashed = await hashPassword(password);
  // Both or neither: the invitation is used up only when the account is made, and only one account can use it
  const [made] = await (await accountsDB()).batch([
    {
      sql: `INSERT INTO users (id, email, password, admin, created_at)
            SELECT ?, ?, ?, COALESCE((SELECT admin FROM links WHERE hash=? AND kind='invite'), 0), ?
            WHERE NOT EXISTS (SELECT 1 FROM users WHERE email=?) AND CASE WHEN ? THEN EXISTS (SELECT 1 FROM links WHERE hash=? AND kind='invite')
              ELSE (SELECT COUNT(*) FROM users)<? AND (SELECT COUNT(*) FROM users WHERE created_at>?)<? END`,
      args: [id, email, hashed, hash, now(), email, Number(valid), hash, maxAccounts(), now() - 3600, EACH_HOUR],
    },
    { sql: "DELETE FROM links WHERE hash=? AND kind='invite' AND EXISTS (SELECT 1 FROM users WHERE id=?)", args: [hash, id] },
  ], "write");
  if (!made.rowsAffected) {
    if (valid && !(await run("SELECT 1 FROM links WHERE hash=?", hash)).rows.length) throw expired;
    const filled = valid ? null : await noRoom();
    if (filled) throw new Refused(filled, 503);
    throw new Refused("That didn't work. If you already have an account, log in instead.", 409);
  }
  await startSession(event, id);
}

export async function resetPassword(event: Visit, token: string, password: string) {
  attempt(`reset ${place(event).network}`, 20);
  checkNew(password);
  const hashed = await hashPassword(password);
  const link = (await run("DELETE FROM links WHERE hash=? AND kind='reset' AND expires>? RETURNING user_id", sha256(token), now())).rows[0];
  if (!link) throw new Refused("This link doesn't work any more. Ask for a new one.", 403);
  await (await accountsDB()).batch([
    { sql: "UPDATE users SET password=? WHERE id=?", args: [hashed, link.user_id] },
    { sql: "DELETE FROM sessions WHERE user_id=?", args: [link.user_id] },
  ], "write");
  const user = (await run("SELECT email, disabled FROM users WHERE id=?", link.user_id)).rows[0];
  if (!user || user.disabled) throw new Refused("This account is turned off. Ask whoever runs this Kotobako.", 403);
  tries.delete(`email ${user.email}`);
  await startSession(event, String(link.user_id));
}

// ── One's own account ───────────────────────────────────────────────────

export async function account(user: User) {
  const sessions = (await run("SELECT id, created_at, seen_at, address, agent FROM sessions WHERE user_id=? AND expires>? ORDER BY seen_at DESC", user.id, now())).rows;
  const history = (await run("SELECT at, ok, address, agent FROM logins WHERE user_id=? AND at>? ORDER BY at DESC, id DESC LIMIT 200", user.id, now() - HISTORY_DAYS * DAY)).rows;
  return {
    email: user.email, admin: user.admin,
    sessions: sessions.map((s) => ({ ...s, here: s.id === user.session })), history: history.map((h) => ({ ...h, ok: !!h.ok })),
  };
}

// Signs out one device, or every other one
export const endSession = (user: User, id: string | null) => (id
  ? run("DELETE FROM sessions WHERE user_id=? AND id=?", user.id, id)
  : run("DELETE FROM sessions WHERE user_id=? AND id<>?", user.id, user.session));

async function confirmPassword(user: User, password: string) {
  attempt(`confirm ${user.id}`, 10);
  const row = (await run("SELECT password FROM users WHERE id=?", user.id)).rows[0];
  if (password.length > 200 || !row || !(await matches(password, String(row.password)))) throw new Refused("Your current password isn't right", 403);
  tries.delete(`confirm ${user.id}`);
}

export async function changePassword(user: User, old: string, password: string) {
  checkNew(password);
  await confirmPassword(user, old);
  await run("UPDATE users SET password=? WHERE id=?", await hashPassword(password), user.id);
  await endSession(user, null);
}

export async function deleteAccount(event: Visit, user: User, password: string) {
  await confirmPassword(user, password);
  const { others, admins } = (await run("SELECT COUNT(*) others, COALESCE(SUM(admin AND NOT disabled), 0) admins FROM users WHERE id<>?", user.id)).rows[0];
  if (user.admin && others && !admins) throw new Refused("You are the only admin, and other people have accounts here. Make someone else an admin first.", 409);
  await erase(user.id);
  event.cookies.delete(COOKIE, { path: "/" });
}

async function erase(id: string) {
  await (await accountsDB()).batch(["sessions", "logins", "links"].map((t) => ({ sql: `DELETE FROM ${t} WHERE user_id=?`, args: [id] }))
    .concat({ sql: "DELETE FROM users WHERE id=?", args: [id] }), "write");
  await closeUser(id);
  rmSync(userFolder(id), { recursive: true, force: true, maxRetries: 5 });
}

// ── For the admin ───────────────────────────────────────────────────────

// Who has an account, and how much room it takes; never what is in it
export async function users() {
  const { rows } = await run(`SELECT id, email, admin, disabled, created_at, (SELECT MAX(seen_at) FROM sessions WHERE user_id=users.id) seen_at FROM users ORDER BY created_at, email`);
  return rows.map((u) => ({ ...u, admin: !!u.admin, disabled: !!u.disabled, size: folderSize(String(u.id)) }));
}

export async function changeUser(by: User, id: string, changes: { admin?: boolean; disabled?: boolean }) {
  if (id === by.id) throw new Refused("Another admin has to change that for you"); // so there is always one left
  if (!(await run("SELECT 1 FROM users WHERE id=?", id)).rows.length) throw new Refused("Account not found", 404);
  if (typeof changes.admin === "boolean") await run("UPDATE users SET admin=? WHERE id=?", Number(changes.admin), id);
  if (typeof changes.disabled === "boolean") await run("UPDATE users SET disabled=? WHERE id=?", Number(changes.disabled), id);
  if (changes.disabled) await run("DELETE FROM sessions WHERE user_id=?", id);
}

// Only an account that is turned off, so it takes two steps to lose someone's cards
export async function deleteUser(by: User, id: string) {
  if (id === by.id) throw new Refused("Delete your own account on the Account page");
  const user = (await run("SELECT disabled FROM users WHERE id=?", id)).rows[0];
  if (!user) throw new Refused("Account not found", 404);
  if (!user.disabled) throw new Refused("Turn the account off first", 409);
  await erase(id);
}

export const firstAdmin = async () => (await run("SELECT id FROM users WHERE admin=1 AND disabled=0 ORDER BY created_at LIMIT 1")).rows[0]?.id as string | undefined;

// ── Each person's data ──────────────────────────────────────────────────

const fileSize = (id: string) => { try { return statSync(join(userFolder(id), "kotobako.db")).size; } catch { return 0; } };
// The file and its copies
function folderSize(id: string): number {
  const copies = join(userFolder(id), "backups");
  let total = fileSize(id);
  if (existsSync(copies)) for (const f of readdirSync(copies)) try { total += statSync(join(copies, f)).size; } catch { /* just removed */ }
  return total;
}

// Deleting cards leaves empty room in the file. It is given back when the file is too large, so deleting helps.
export async function isFull(id: string): Promise<boolean> {
  if (fileSize(id) <= LIMIT) return false;
  return withUser(id, async () => {
    const pragma = async (name: string) => Number(Object.values((await getDB().execute(`PRAGMA ${name}`)).rows[0])[0]);
    if (await pragma("freelist_count") > await pragma("page_count") / 10) await getDB().execute("VACUUM");
    return fileSize(id) > LIMIT;
  });
}

export async function withUser<T>(id: string, work: () => T | Promise<T>): Promise<T> {
  const isNew = await openUser(id);
  return asUser(id, async () => {
    if (isNew) await matchFirstDeck();
    return work();
  });
}

// ── Starting, and once a day ────────────────────────────────────────────

// Without email there is one way to be sure who the admin is: whoever can read what the server writes
export async function prepareAccounts(log: (text: string) => void = console.log) {
  await run("DELETE FROM links WHERE admin=1");
  if (!(await firstAdmin())) {
    const token = await makeLink("invite", INVITE_DAYS, { admin: true });
    log(`[accounts] There is no admin yet. To make your account, open this on your Kotobako's address (it works once): /signup#${token}`);
  }
  const forgot = cleanEmail(process.env.KOTOBAKO_RESET ?? "");
  if (!forgot) return;
  const user = (await run("SELECT id FROM users WHERE email=?", forgot)).rows[0];
  log(user ? `[accounts] To choose a new password for ${forgot}, open this within a day: /reset#${await resetLink(String(user.id))}` : `[accounts] KOTOBAKO_RESET: ${forgot} has no account`);
}

export async function dailyAccounts() {
  const db = await accountsDB(), at = now();
  await db.batch([
    { sql: "DELETE FROM sessions WHERE expires<?", args: [at] }, { sql: "DELETE FROM links WHERE expires<?", args: [at] },
    { sql: "DELETE FROM logins WHERE at<?", args: [at - HISTORY_DAYS * DAY] },
  ], "write");
  const folder = join(DATA_DIR, "backups"), path = join(folder, `accounts-${new Date().toLocaleDateString("sv")}.db`);
  mkdirSync(folder, { recursive: true });
  if (!existsSync(path)) await db.execute({ sql: "VACUUM INTO ?", args: [path] });
  for (const old of readdirSync(folder).filter((f) => /^accounts-\d{4}-\d\d-\d\d\.db$/.test(f)).sort().slice(0, -KEEP_BACKUPS)) rmSync(join(folder, old), { force: true });
  for (const { id } of (await run("SELECT id FROM users")).rows) {
    if (!fileSize(String(id)) || statSync(join(userFolder(String(id)), "kotobako.db")).mtimeMs < Date.now() - 2 * DAY * 1000) continue; // nothing new since the last copy
    await withUser(String(id), () => dailyBackup()).catch((e) => console.error("[backup]", id, e.message));
  }
}
