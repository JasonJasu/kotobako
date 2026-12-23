import { json } from "@sveltejs/kit";
import { worthSaving } from "#lib/server/searches.ts";

export const GET = async ({ url }) => json(await worthSaving(url.searchParams.get("language") ?? ""));
