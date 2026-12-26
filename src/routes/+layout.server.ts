import { usesOnlineVoice } from "#lib/server/online-voice.ts";
import { accountsAddress, PREVIEW } from "#lib/server/preview.ts";
import { ACCOUNTS } from "#lib/server/user.ts";

// Where people can give something for the costs, such as a page on Ko-fi or Open Collective
const donate = /^https:\/\/\S+$/.test(process.env.KOTOBAKO_DONATE_URL ?? "") ? process.env.KOTOBAKO_DONATE_URL! : null;

export const load = ({ locals }) => ({
  preview: PREVIEW, onlineVoice: usesOnlineVoice(), donate, accounts: ACCOUNTS,
  signUpAt: PREVIEW ? accountsAddress() : null,
  user: locals.user ? { email: locals.user.email, admin: locals.user.admin } : null,
});
