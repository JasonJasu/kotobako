import { json } from "@sveltejs/kit";
import { voices } from "#lib/languages/japanese/server/voice.ts";

export const GET = async () => json(await voices());
