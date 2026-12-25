import { usesOnlineVoice } from "#lib/server/online-voice.ts";
import { PREVIEW } from "#lib/server/preview.ts";

export const load = () => ({ preview: PREVIEW, onlineVoice: usesOnlineVoice() });
