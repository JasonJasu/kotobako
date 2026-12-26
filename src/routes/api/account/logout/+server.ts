import { logOut } from "#lib/server/accounts.ts";
import { member, told } from "#lib/server/gate.ts";

export const POST = (event) => told(() => logOut(event, member(event)));
