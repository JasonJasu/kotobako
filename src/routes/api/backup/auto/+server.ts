import { json } from "@sveltejs/kit";
import { restoreFile } from "$lib/server/backup";
import { listBackups } from "$lib/server/db";

export const GET = () => json(listBackups());

export async function POST({ request }) {
  const { name } = await request.json();
  try {
    return json(await restoreFile(name));
  } catch (e: any) {
    return json({ error: e.message }, { status: 400 });
  }
}
