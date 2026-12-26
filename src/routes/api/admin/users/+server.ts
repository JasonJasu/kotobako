import { readBody } from "#lib/server/body.ts";
import { changeUser, deleteUser, users } from "#lib/server/accounts.ts";
import { admin, told } from "#lib/server/gate.ts";

export const GET = (event) => told(() => { admin(event); return users(); });

export async function PATCH(event) {
  const { id, admin: isAdmin, disabled } = await readBody(event.request, { id: "text" });
  return told(async () => { await changeUser(admin(event), id, { admin: isAdmin, disabled }); return users(); });
}

export const DELETE = (event) => told(async () => {
  await deleteUser(admin(event), event.url.searchParams.get("id") ?? "");
  return users();
});
