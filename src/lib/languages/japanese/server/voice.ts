// Natural Japanese speech with the right pitch accent, from a COEIROINK engine on this computer, or a VOICEVOX engine.
// COEIROINK is used when it is already running, or started from the folder named in voice-engine.txt.
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DICT_DB_PATH, getDictDB } from "#lib/server/dict-db.ts";
import { PREVIEW } from "#lib/server/preview.ts";
import { getSettings } from "#lib/server/settings.ts";
import { toHiragana } from "../romaji";
import { pitchAccent } from "./pitch";
import { wayToSay } from "./sounds";
import { voicevoxSpeak, voicevoxVoices } from "./voicevox";

interface Mora { phoneme: string; hira: string; accent: number }
export interface Voice { id: string; name: string; credit: string }

const base = () => process.env.VOICE_URL ?? "http://127.0.0.1:50032";

async function engine(path: string, body?: object, timeout = 5000): Promise<Response> {
  const res = await fetch(base() + path, {
    signal: AbortSignal.timeout(timeout),
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`Voice engine: ${res.status}`);
  return res;
}

// The folder is only read from a file on this computer: a setting could be changed from another device
function engineFolder(): string | null {
  const folder = (process.env.VOICE_ENGINE ?? (existsSync("voice-engine.txt") ? readFileSync("voice-engine.txt", "utf8") : "")).trim();
  return [folder, join(folder, "engine")].find((f) => folder && existsSync(join(f, "engine.exe"))) ?? null;
}

export async function startVoice() {
  const folder = engineFolder();
  if (!folder || (await coeiroinkVoices()).length) return;
  const child = spawn(join(folder, "engine.exe"), [], { cwd: folder, stdio: "ignore" });
  child.on("error", (e) => console.error("[voice] could not start:", e.message));
  child.on("exit", (code) => { if (code) console.error("[voice] the engine stopped with code", code); });
  process.on("exit", () => child.kill());

  // The first word loads the voice, which can take a while, so say one before anyone asks
  let running = true;
  child.on("exit", () => (running = false));
  for (let i = 0; i < 60 && running && !(await coeiroinkVoices()).length; i++) await new Promise((r) => setTimeout(r, 2000));
  if (running) await speak("あ", null, 60000).catch((e) => console.error("[voice] slow to load:", e.message));
}

// Its terms don't allow giving the audio to just anyone, so the public preview never uses it
async function coeiroinkVoices(): Promise<Voice[]> {
  if (PREVIEW) return [];
  const speakers = await engine("/v1/speakers", undefined, 1500).then((res) => res.json()).catch(() => []);
  return speakers.flatMap((s: any) => s.styles.map((t: any) => ({ id: `${s.speakerUuid}/${t.styleId}`, name: `${s.speakerName} (${t.styleName})`, credit: `COEIROINK:${s.speakerName}` })));
}

// Empty when no engine is running
let known: { voices: Voice[]; at: number } = { voices: [], at: 0 };
export async function voices(): Promise<Voice[]> {
  if (Date.now() - known.at < (known.voices.length ? 60000 : 2000)) return known.voices;
  const found = await Promise.all([coeiroinkVoices, voicevoxVoices].map((list) => list().catch(() => [])));
  known = { voices: found.flat(), at: Date.now() };
  return known.voices;
}

// How to say a word: one list of sounds per phrase, each marked high (1) or low (0)
export async function prosody(word: string, reading: string | null): Promise<Mora[][]> {
  const estimate = async (text: string): Promise<Mora[][]> => (await (await engine("/v1/estimate_prosody", { text })).json()).detail;
  const { phrases, accent } = await wayToSay(word, reading, estimate, (p) => p.map((m) => m.hira));
  if (accent === undefined) return phrases;
  return [phrases.flat().map((m, i) => ({ ...m, accent: Number(accent === 1 ? i === 0 : i > 0 && (accent === 0 || i < accent)) }))];
}

async function coeiroinkSpeak(word: string, reading: string | null, id: string, timeout?: number): Promise<ArrayBuffer> {
  const [speakerUuid, style] = id.split("/");
  return (await engine("/v1/synthesis", {
    speakerUuid, styleId: Number(style), text: word, prosodyDetail: await prosody(word, reading), speedScale: 0.9, volumeScale: 1, pitchScale: 0,
    intonationScale: 1, prePhonemeLength: 0.1, postPhonemeLength: 0.1, outputSamplingRate: 24000,
  }, timeout)).arrayBuffer();
}

// The public preview only says what is in the dictionary, or a single letter: not whatever someone types
async function isListed(word: string, reading: string | null): Promise<boolean> {
  if (!reading && /^[ぁ-ゖァ-ヺー]{1,3}$/.test(word)) return true;
  const db = await getDictDB(), same = (r: Record<string, unknown>) => !reading || toHiragana(String(r.reading ?? word)) === toHiragana(reading);
  return (await db.execute({ sql: "SELECT reading FROM forms WHERE language='Japanese' AND form=?", args: [word] })).rows.some(same)
    || (await db.execute({ sql: "SELECT reading FROM names WHERE word=?", args: [word] })).rows.some(same);
}

const FILES = join(dirname(DICT_DB_PATH), "speech"), MOST_FILES = 5000; // about 250 MB
// In the preview a word is only made once, however many visitors play it
async function onceForAll(key: string, make: () => Promise<ArrayBuffer | null>): Promise<ArrayBuffer | null> {
  const path = join(FILES, `${createHash("sha256").update(key).digest("hex")}.wav`);
  const kept = await readFile(path).catch(() => null);
  if (kept) return new Uint8Array(kept).buffer;
  const audio = await make();
  if (!audio) return null;
  try {
    await mkdir(FILES, { recursive: true });
    const part = `${path}.${randomUUID()}`;
    if ((await readdir(FILES)).length < MOST_FILES) await writeFile(part, new Uint8Array(audio)).then(() => rename(part, path));
  } catch (e: any) { console.error("[voice] could not keep a word:", e.message); } // it can still be heard
  return audio;
}

const spoken = new Map<string, ArrayBuffer>(); // recent words, oldest first

// Returns WAV audio, or null when no engine is running or natural voices are turned off
export async function speak(word: string, reading: string | null, timeout?: number): Promise<ArrayBuffer | null> {
  const { voice } = await getSettings();
  if (voice === "off") return null;
  const available = await voices();
  const chosen = (available.find((v) => v.id === voice) ?? available[0])?.id;
  if (!chosen || (PREVIEW && !(await isListed(word, reading)))) return null;
  const key = JSON.stringify([chosen, word, reading, await pitchAccent(word, reading)]); // the accent may be installed later
  let audio = spoken.get(key) ?? null;
  if (!audio) {
    const make = () => (chosen.startsWith("voicevox/") ? voicevoxSpeak : coeiroinkSpeak)(word, reading, chosen, timeout);
    audio = await (PREVIEW ? onceForAll(key, make) : make());
    if (!audio) return null;
    spoken.set(key, audio);
    if (spoken.size > 200) spoken.delete(spoken.keys().next().value!);
  }
  return audio;
}
