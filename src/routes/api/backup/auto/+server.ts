import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { restoreFile } from "#lib/server/backup.ts";
import { listBackups } from "#lib/server/db.ts";

export const GET = () => json(listBackups());

export async function POST({ request }) {
  const { name } = await readBody(request, { name: "text" });
  try {
    return json(await restoreFile(name));
  } catch (e: any) {
    return json({ error: e.message }, { status: 400 });
  }
}
