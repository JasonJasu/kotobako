import { json } from "@sveltejs/kit";
import { voices } from "#lib/server/voice.ts";

export const GET = async () => json(await voices());
