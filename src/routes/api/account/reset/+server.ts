import { readBody } from "#lib/server/body.ts";
import { resetPassword } from "#lib/server/accounts.ts";
import { told } from "#lib/server/gate.ts";

export async function POST(event) {
  const { token, password } = await readBody(event.request, { token: "text", password: "text" });
  return told(() => resetPassword(event, token, password));
}
