import { readBody } from "#lib/server/body.ts";
import { changePassword } from "#lib/server/accounts.ts";
import { member, told } from "#lib/server/gate.ts";

export async function POST(event) {
  const { old, password } = await readBody(event.request, { old: "text", password: "text" });
  return told(() => changePassword(member(event), old, password));
}
