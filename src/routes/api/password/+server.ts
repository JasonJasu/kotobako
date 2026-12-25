import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { hasPassword, isThisComputer, setPassword } from "#lib/server/auth.ts";
import { networkAddresses } from "#lib/server/network.js";

// What the settings page needs to help connect a phone
export async function GET(event) {
  const local = isThisComputer(event), port = event.request.headers.get("host")?.split(":")[1] ?? "80";
  const addresses = local ? (await networkAddresses()).map((a) => `http://${a}:${port}`) : [];
  // `npm start` listens on the network; the development server doesn't
  return json({ local, set: await hasPassword(), listening: process.env.HOST === "0.0.0.0", addresses });
}

export async function POST(event) {
  if (!isThisComputer(event)) return json({ error: "Change the password on the computer Kotobako runs on" }, { status: 403 });
  const { password } = await readBody(event.request);
  if (password !== null && (typeof password !== "string" || password.length < 6)) {
    return json({ error: "Use at least 6 characters" }, { status: 400 });
  }
  await setPassword(password);
  return json({ ok: true });
}
