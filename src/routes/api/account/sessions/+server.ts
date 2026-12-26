import { account, endSession } from "#lib/server/accounts.ts";
import { member, told } from "#lib/server/gate.ts";

// ?id= signs out one device; without it, every other one
export const DELETE = (event) => told(async () => {
  const user = member(event);
  await endSession(user, event.url.searchParams.get("id"));
  return account(user);
});
