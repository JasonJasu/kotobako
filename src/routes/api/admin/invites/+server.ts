import { readBody } from "#lib/server/body.ts";
import { invite, invites, removeInvite } from "#lib/server/accounts.ts";
import { admin, told } from "#lib/server/gate.ts";

export const GET = (event) => told(() => { admin(event); return invites(); });

// The link can only be shown now, because just its hash is kept
export async function POST(event) {
  const { note } = await readBody(event.request, { note: "text?" });
  return told(async () => { admin(event); return { path: `/signup#${await invite(note ?? "")}`, invites: await invites() }; });
}

export const DELETE = (event) => told(async () => {
  admin(event);
  await removeInvite(event.url.searchParams.get("id") ?? "");
  return invites();
});
