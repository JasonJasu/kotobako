import { json } from "@sveltejs/kit";
import { progress } from "#lib/server/progress.ts";

export async function GET({ url }) {
  return json(await progress(url.searchParams.get("deck_id")));
}
