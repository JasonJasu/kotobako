import { json } from "@sveltejs/kit";
import { hasPassword, logIn } from "$lib/server/auth";

export async function GET() {
  return json({ ready: await hasPassword() });
}

export async function POST(event) {
  const { password } = await event.request.json();
  const error = await logIn(event, String(password ?? ""));
  return error ? json({ error }, { status: 401 }) : json({ ok: true });
}
