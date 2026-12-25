import { json } from "@sveltejs/kit";
import { exportAll, restoreAll } from "#lib/server/backup.ts";
import { writeValue } from "#lib/server/settings.ts";

export async function GET() {
  const name = `kotobako-backup-${new Date().toLocaleDateString("sv")}.json`;
  const text = JSON.stringify(await exportAll());
  await writeValue("backup_downloaded", Date.now());
  return new Response(text, {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${name}"` },
  });
}

export async function POST({ request }) {
  try {
    return json(await restoreAll(await request.json()));
  } catch (e: any) {
    return json({ error: e instanceof SyntaxError ? "This isn't a Kotobako backup file" : e.message }, { status: 400 });
  }
}
