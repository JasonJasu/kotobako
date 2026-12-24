import { json } from "@sveltejs/kit";
import { levelProgress } from "#lib/server/progress.ts";

// Apart from the rest of Progress: without level lists, the words used most are counted first
export async function GET({ url }) {
  return json(await levelProgress(url.searchParams.get("deck_id")));
}
