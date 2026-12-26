// Speech from Google Translate, for devices without a voice for the language. ONLINE_VOICE=off turns it off.
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { getDictDB } from "./dict-db";
import { onceForAll } from "./spoken-files";
import { ACCOUNTS, PUBLIC } from "./user";

// With accounts it has to be turned on, because Google's terms may not allow it there
export const usesOnlineVoice = () => (ACCOUNTS ? /^(on|1|yes|true)$/i : /^(?!(off|0|no|false)$)/i).test(process.env.ONLINE_VOICE ?? "");

async function fetchSpeech(text: string, lang: string): Promise<ArrayBuffer | null> {
  const { code = "ja", onlineVoice = code } = language(lang);
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${onlineVoice}&client=gtx&ttsspeed=0.85`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  return res?.ok ? res.arrayBuffer() : null;
}

// What the page with the letters of a language plays: words, names of letters and syllables
const lettersOf = new Map<string, Set<string>>();
function isOnLetterPage(text: string, lang: string): boolean {
  if (!lettersOf.has(lang)) {
    const { scripts, tables = [] } = language(lang).writing ?? {}, ways = scripts?.map((s) => s.write) ?? [(s: string) => s];
    lettersOf.set(lang, new Set(tables.flatMap((t) => t.letters).flatMap((l) => (!l ? [] : [
      l.word?.replace(/\u0301/g, ""), l.name, ...ways.map((write) => write(l.letter).split(" ")[0]), ...(l.tones ?? []).map((t) => t.word),
    ])).flatMap((s) => (s ? [s.trim()] : []))));
  }
  return lettersOf.get(lang)!.has(text);
}

// Whether a visitor may hear this: it is in the dictionary, and not just something they typed
async function isListed(text: string, lang: string): Promise<boolean> {
  if (isOnLetterPage(text, lang)) return true;
  const db = await getDictDB();
  if ((await db.execute({ sql: "SELECT 1 FROM forms WHERE language=? AND form IN (?,?) LIMIT 1", args: [lang, text, text.toLowerCase()] })).rows.length) return true;
  return !!rules(lang).names && (await db.execute({ sql: "SELECT 1 FROM names WHERE word=? OR reading=? OR sound=? LIMIT 1", args: [text, text, text] })).rows.length > 0;
}

const NEW_A_MINUTE = 30; // words fetched for everyone together; those fetched before don't count
let since = 0, fetched = 0;
function mayFetch(now = Date.now()): boolean {
  if (now - since > 60_000) { since = now; fetched = 0; }
  return ++fetched <= NEW_A_MINUTE;
}

// MP3 audio, or null
export async function onlineSpeech(text: string, lang: string): Promise<ArrayBuffer | null> {
  if (!usesOnlineVoice()) return null;
  if (!PUBLIC) return fetchSpeech(text, lang);
  if (!(await isListed(text, lang))) return null;
  return onceForAll("mp3", JSON.stringify([lang, text]), async () => (mayFetch() ? fetchSpeech(text, lang) : null));
}
