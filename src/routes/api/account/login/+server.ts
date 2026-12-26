import { readBody } from "#lib/server/body.ts";
import { logIn } from "#lib/server/accounts.ts";
import { told } from "#lib/server/gate.ts";

export async function POST(event) {
  const { email, password } = await readBody(event.request, { email: "text", password: "text" });
  return told(() => logIn(event, email, password));
}
