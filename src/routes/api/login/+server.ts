import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { hasPassword, logIn } from "#lib/server/auth.ts";
import { getSettings } from "#lib/server/settings.ts";

export async function GET() {
  return json({ ready: await hasPassword(), theme: (await getSettings()).theme });
}

export async function POST(event) {
  const { password } = await readBody(event.request);
  const error = await logIn(event, String(password ?? ""));
  return error ? json({ error }, { status: 401 }) : json({ ok: true });
}
