import { readBody } from "#lib/server/body.ts";
import { resetLink } from "#lib/server/accounts.ts";
import { admin, told } from "#lib/server/gate.ts";

export async function POST(event) {
  const { id } = await readBody(event.request, { id: "text" });
  return told(async () => { admin(event); return { path: `/reset#${await resetLink(id)}` }; });
}
