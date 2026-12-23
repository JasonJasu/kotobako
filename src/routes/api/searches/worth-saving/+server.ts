import { json } from "@sveltejs/kit";
import { worthSaving } from "$lib/server/searches";

export const GET = async ({ url }) => json(await worthSaving(url.searchParams.get("language") ?? ""));
