import { json } from "@sveltejs/kit";
import { getSettings, saveSettings } from "$lib/server/settings";

export async function GET() {
  return json(await getSettings());
}

export async function PATCH({ request }) {
  const error = await saveSettings(await request.json());
  return error ? json({ error }, { status: 400 }) : json(await getSettings());
}
