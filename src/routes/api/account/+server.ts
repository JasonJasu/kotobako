import { readBody } from "#lib/server/body.ts";
import { account, deleteAccount } from "#lib/server/accounts.ts";
import { member, told } from "#lib/server/gate.ts";

export const GET = (event) => told(() => account(member(event)));

// Deletes the account and everything in it
export async function DELETE(event) {
  const { password } = await readBody(event.request, { password: "text" });
  return told(() => deleteAccount(event, member(event), password));
}
