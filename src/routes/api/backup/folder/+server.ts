import { readBody } from "#lib/server/body.ts";
import { json } from "@sveltejs/kit";
import { isThisComputer } from "#lib/server/auth.ts";
import { readValue } from "#lib/server/settings.ts";
import { chooseSecondFolder, saveSecondBackup, secondBackup } from "#lib/server/second-backup.ts";

// Where the folder is only matters, and is only shown, on the computer Kotobako runs on
const status = async (local: boolean) => {
  const { folder, ...rest } = secondBackup();
  return { ...rest, on: !!folder, local, folder: local ? folder : null, downloaded: (await readValue("backup_downloaded")) ?? null };
};

export const GET = async (event) => json(await status(isThisComputer(event)));

export async function POST(event) {
  if (!isThisComputer(event)) return json({ error: "Choose the folder on the computer Kotobako runs on" }, { status: 403 });
  const { folder } = await readBody(event.request);
  if (folder !== null && typeof folder !== "string") return json({ error: "folder required" }, { status: 400 });
  try {
    await chooseSecondFolder(folder);
  } catch (e: any) {
    return json({ error: e.message }, { status: 400 });
  }
  return json(await status(true));
}

// Saves a copy now
export async function PUT(event) {
  await saveSecondBackup();
  return json(await status(isThisComputer(event)));
}
