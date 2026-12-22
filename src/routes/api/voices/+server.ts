import { json } from "@sveltejs/kit";
import { voices } from "$lib/server/voice";

export const GET = async () => json(await voices());
