// The computer Kotobako runs on is always trusted. Every other device needs the password.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { RequestEvent } from "@sveltejs/kit";
import { readValue, writeValue } from "./settings";

const COOKIE = "kotobako_session";
const envPassword = () => process.env.KOTOBAKO_PASSWORD || process.env.KOTOBA_PASSWORD; // the name before December 2026
const SESSION_DAYS = 90;
const MAX_SESSIONS = 20;
type Session = { hash: string; expires: number };

const now = () => Math.floor(Date.now() / 1000);
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const scrypt = (password: string, salt: string) => scryptSync(password, salt, 32).toString("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function isThisComputer(event: Pick<RequestEvent, "getClientAddress" | "request">): boolean {
  const { headers } = event.request;
  // Forwarded requests come from somewhere else, even if the proxy runs here
  if (headers.has("x-forwarded-for") || headers.has("forwarded")) return false;
  // Checking the host name too stops other websites from reaching Kotobako through a rebound domain
  const host = (headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) return false;
  return /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/.test(event.getClientAddress());
}

export async function hasPassword(): Promise<boolean> {
  return !!envPassword() || !!(await readValue("password"));
}

export async function setPassword(password: string | null) {
  const salt = randomBytes(16).toString("hex");
  await writeValue("password", password === null ? null : { salt, hash: scrypt(password, salt) });
  await writeValue("sessions", []); // signs out every device
}

async function checkPassword(password: string): Promise<boolean> {
  const stored = await readValue("password");
  if (stored) return same(scrypt(password, stored.salt), stored.hash);
  const fromEnv = envPassword();
  return !!fromEnv && same(sha256(password), sha256(fromEnv));
}

const failures = new Map<string, { count: number; until: number }>();

// Returns an error message, or null once signed in
export async function logIn(event: RequestEvent, password: string): Promise<string | null> {
  const address = event.getClientAddress();
  const failed = failures.get(address);
  if (failed && failed.until > now()) return `Too many tries. Wait ${failed.until - now()} seconds.`;
  if (!(await checkPassword(password))) {
    const count = (failed?.count ?? 0) + 1;
    failures.set(address, { count, until: count >= 5 ? now() + 30 * 2 ** Math.min(count - 5, 6) : 0 });
    return "Wrong password";
  }
  failures.delete(address);
  const token = randomBytes(32).toString("hex");
  const sessions: Session[] = ((await readValue("sessions")) ?? []).filter((s: Session) => s.expires > now());
  sessions.push({ hash: sha256(token), expires: now() + SESSION_DAYS * 86400 });
  await writeValue("sessions", sessions.slice(-MAX_SESSIONS));
  event.cookies.set(COOKIE, token, {
    path: "/", httpOnly: true, sameSite: "strict", maxAge: SESSION_DAYS * 86400,
    secure: event.request.headers.get("x-forwarded-proto") === "https", // home networks use plain http
  });
  return null;
}

export async function isAllowed(event: RequestEvent): Promise<boolean> {
  if (isThisComputer(event)) return true;
  const token = event.cookies.get(COOKIE);
  if (!token || !(await hasPassword())) return false;
  const hash = sha256(token);
  return ((await readValue("sessions")) ?? []).some((s: Session) => s.expires > now() && same(s.hash, hash));
}

// Stops other websites from sending changes to Kotobako through the user's browser
export function isCrossSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin || ["GET", "HEAD"].includes(request.method)) return false;
  try { return new URL(origin).host !== request.headers.get("host"); } catch { return true; }
}
