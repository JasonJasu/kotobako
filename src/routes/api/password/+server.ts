import { readBody } from "#lib/server/body.ts";
import { networkInterfaces } from "node:os";
import { json } from "@sveltejs/kit";
import { hasPassword, isThisComputer, setPassword } from "#lib/server/auth.ts";

// What the settings page needs to help connect a phone
export async function GET(event) {
  const addresses = Object.values(networkInterfaces()).flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))
    .map((a) => `http://${a!.address}:${event.request.headers.get("host")?.split(":")[1] ?? "80"}`);
  const local = isThisComputer(event);
  // `npm start` listens on the network; the development server doesn't
  return json({ local, set: await hasPassword(), listening: process.env.HOST === "0.0.0.0", addresses: local ? addresses : [] });
}

export async function POST(event) {
  if (!isThisComputer(event)) return json({ error: "Change the password on the computer Kotoba runs on" }, { status: 403 });
  const { password } = await readBody(event.request);
  if (password !== null && (typeof password !== "string" || password.length < 6)) {
    return json({ error: "Use at least 6 characters" }, { status: 400 });
  }
  await setPassword(password);
  return json({ ok: true });
}
