// Keeps installed dictionaries up to date when the setting is on
import { installPack, listPacks } from "./dictionaries";
import { getSettings } from "./settings";

const EVERY = 30 * 86400_000;
const RETRY = 86400_000;

export const updateErrors = new Map<string, string>(); // pack → why its last automatic update failed
const tried = new Map<string, number>();

// Updates one dictionary at most, and returns its id
export async function autoUpdate(now = Date.now()): Promise<string | null> {
  if (!(await getSettings()).auto_update) return null;
  const packs = await listPacks();
  if (packs.some((p) => p.installing)) return null;
  const pack = packs.find((p) => p.installed && p.changes && !p.large
    && now - p.current * 1000 > EVERY && now - (tried.get(p.id) ?? -Infinity) > RETRY);
  if (!pack) return null;
  tried.set(pack.id, now);
  try {
    await installPack(pack.id, () => {}, { ifNewer: true, careful: true });
    updateErrors.delete(pack.id);
  } catch (e: any) {
    console.error("[dictionaries] automatic update failed:", e);
    updateErrors.set(pack.id, e.message);
  }
  return pack.id;
}
