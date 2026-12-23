import { json } from "@sveltejs/kit";
import { exportAll, restoreAll } from "#lib/server/backup.ts";

export async function GET() {
  const name = `kotoba-backup-${new Date().toLocaleDateString("sv")}.json`;
  return new Response(JSON.stringify(await exportAll()), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${name}"` },
  });
}

export async function POST({ request }) {
  try {
    return json(await restoreAll(await request.json()));
  } catch (e: any) {
    return json({ error: e instanceof SyntaxError ? "This isn't a Kotoba backup file" : e.message }, { status: 400 });
  }
}
