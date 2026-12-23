import { json } from "@sveltejs/kit";
import { isThisComputer } from "$lib/server/auth";
import { chooseSecondFolder, saveSecondBackup, secondBackup, suggestedFolder } from "$lib/server/second-backup";

// Where the folder is only matters, and is only shown, on the computer Kotoba runs on
const status = (local: boolean) => {
  const { folder, ...rest } = secondBackup();
  return { ...rest, on: !!folder, local, folder: local ? folder : null, suggested: local ? suggestedFolder() : null };
};

export const GET = (event) => json(status(isThisComputer(event)));

export async function POST(event) {
  if (!isThisComputer(event)) return json({ error: "Choose the folder on the computer Kotoba runs on" }, { status: 403 });
  const { folder } = await event.request.json();
  if (folder !== null && typeof folder !== "string") return json({ error: "folder required" }, { status: 400 });
  try {
    await chooseSecondFolder(folder);
  } catch (e: any) {
    return json({ error: e.message }, { status: 400 });
  }
  return json(status(true));
}

// Saves a copy now
export async function PUT(event) {
  await saveSecondBackup();
  return json(status(isThisComputer(event)));
}
