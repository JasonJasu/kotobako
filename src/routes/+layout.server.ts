import { signUpOpen } from "#lib/server/accounts.ts";
import { usesOnlineVoice } from "#lib/server/online-voice.ts";
import { PREVIEW } from "#lib/server/preview.ts";
import { ACCOUNTS, VISITORS } from "#lib/server/user.ts";

// Where people can give something for the costs, such as a page on Ko-fi or Open Collective
const donate = /^https:\/\/\S+$/.test(process.env.KOTOBAKO_DONATE_URL ?? "") ? process.env.KOTOBAKO_DONATE_URL! : null;

export const load = ({ locals }) => ({
  preview: PREVIEW || !!locals.visitor, // nothing is saved
  onlineVoice: usesOnlineVoice(), donate, accounts: ACCOUNTS, visitors: VISITORS, signUpOpen: ACCOUNTS && signUpOpen(),
  user: locals.user ? { email: locals.user.email, admin: locals.user.admin } : null,
});
