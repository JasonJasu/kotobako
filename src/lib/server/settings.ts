import { getDB } from "./db";

export const DEFAULT_SETTINGS = {
  new_per_day: 15, // per deck
  daily_goal: 0, // cards to study a day, all decks together; 0 for no goal
  show_reading: false, // on the front of the card
  furigana: true, // above example sentences
  explanations: true, // the meaning in the language itself too, if that dictionary is installed
  voice: "", // natural Japanese voice: an id from /api/voices, "" for the first one, "off" for the device's voice
  one_card: false, // study one card at a time instead of the board
  theme: "dark", // light, dark, or system to match the device
  record_activity: true, // time, listening and so on, for a look back later
  auto_update: false, // get new versions of the installed dictionaries every month
  auto_update_large: false, // the very large ones too, every three months
  mode: "flip", // how cards are asked: flip, reverse, cloze, type or listen
};
export type Settings = typeof DEFAULT_SETTINGS;

const VALID: { [K in keyof Settings]: (v: unknown) => boolean } = {
  new_per_day: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1000,
  daily_goal: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1000,
  show_reading: (v) => typeof v === "boolean",
  furigana: (v) => typeof v === "boolean",
  explanations: (v) => typeof v === "boolean",
  voice: (v) => typeof v === "string" && v.length <= 100,
  one_card: (v) => typeof v === "boolean",
  theme: (v) => ["light", "dark", "system"].includes(v as string),
  record_activity: (v) => typeof v === "boolean",
  auto_update: (v) => typeof v === "boolean",
  auto_update_large: (v) => typeof v === "boolean",
  mode: (v) => ["flip", "reverse", "cloze", "type", "listen"].includes(v as string),
};

export async function readValue(key: string): Promise<any> {
  const row = (await getDB().execute({ sql: "SELECT value FROM settings WHERE key=?", args: [key] })).rows[0];
  return row ? JSON.parse(String(row.value)) : undefined;
}

export async function writeValue(key: string, value: unknown) {
  await getDB().execute({
    sql: "INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    args: [key, JSON.stringify(value)],
  });
}

export async function getSettings(): Promise<Settings> {
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    const value = await readValue(key);
    if (value !== undefined) settings[key] = value;
  }
  return settings as Settings;
}

// Returns an error message, or null when everything was saved
export async function saveSettings(changes: Record<string, unknown>): Promise<string | null> {
  for (const [key, value] of Object.entries(changes)) {
    if (!Object.hasOwn(VALID, key)) return `Unknown setting: ${key}`;
    if (!VALID[key as keyof Settings](value)) return `Invalid value for ${key}`;
  }
  for (const [key, value] of Object.entries(changes)) await writeValue(key, value);
  return null;
}
