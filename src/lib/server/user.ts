// Who a request is for, when Kotobako is hosted for several people (KOTOBAKO_ACCOUNTS=1).
// Everything done while answering it sees that person's data only: getDB() asks here whose file to open.
import { AsyncLocalStorage } from "node:async_hooks";
import { PREVIEW } from "./preview";

export const ACCOUNTS = !PREVIEW && /^(1|true|yes|on)$/i.test(process.env.KOTOBAKO_ACCOUNTS ?? "");
// With accounts, people who aren't signed in may look around as in the preview: they get the sample decks, and nothing is saved
export const VISITORS = ACCOUNTS && /^(1|true|yes|on)$/i.test(process.env.KOTOBAKO_VISITORS ?? "");
export const VISITOR = "visitor"; // never the id of an account, and there is no folder for it
export const PUBLIC = PREVIEW || ACCOUNTS; // strangers use it, so lists and voices that may not be passed on are left out

const current = new AsyncLocalStorage<string>();
export const asUser = <T>(id: string, work: () => T): T => current.run(id, work);

// Never falls back to anyone's data: work that belongs to nobody fails
export function currentUser(): string {
  const id = current.getStore();
  if (!id) throw new Error("Nobody is signed in");
  return id;
}
