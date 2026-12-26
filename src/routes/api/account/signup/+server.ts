import { json } from "@sveltejs/kit";
import { readBody } from "#lib/server/body.ts";
import { signUp, signUpOpen } from "#lib/server/accounts.ts";
import { told } from "#lib/server/gate.ts";

export const GET = () => json({ open: signUpOpen() });

export async function POST(event) {
  const { email, password, invite } = await readBody(event.request, { email: "text", password: "text", invite: "text?" });
  return told(() => signUp(event, email, password, invite ?? ""));
}
