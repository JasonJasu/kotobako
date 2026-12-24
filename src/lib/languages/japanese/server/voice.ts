// Natural Japanese speech with the right pitch accent, from a COEIROINK engine on this computer.
// The engine is used when it is already running, or started from the folder named in voice-engine.txt.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getSettings } from "#lib/server/settings.ts";
import { toHiragana, toKatakana } from "../romaji";
import { pitchAccent } from "./pitch";

interface Mora { phoneme: string; hira: string; accent: number }
export interface Voice { id: string; name: string }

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
  if (!folder || (await voices()).length) return;
  const child = spawn(join(folder, "engine.exe"), [], { cwd: folder, stdio: "ignore" });
  child.on("error", (e) => console.error("[voice] could not start:", e.message));
  child.on("exit", (code) => { if (code) console.error("[voice] the engine stopped with code", code); });
  process.on("exit", () => child.kill());

  // The first word loads the voice, which can take a while, so say one before anyone asks
  let running = true;
  child.on("exit", () => (running = false));
  for (let i = 0; i < 60 && running && !(await voices()).length; i++) await new Promise((r) => setTimeout(r, 2000));
  if (running) await speak("あ", null, 60000).catch((e) => console.error("[voice] slow to load:", e.message));
}

// Empty when no engine is running
let known: { voices: Voice[]; at: number } = { voices: [], at: 0 };
export async function voices(): Promise<Voice[]> {
  if (Date.now() - known.at < (known.voices.length ? 60000 : 2000)) return known.voices;
  try {
    const speakers = await (await engine("/v1/speakers", undefined, 1500)).json();
    known = {
      at: Date.now(),
      voices: speakers.flatMap((s: any) => s.styles.map((t: any) => ({ id: `${s.speakerUuid}/${t.styleId}`, name: `${s.speakerName} (${t.styleName})` }))),
    };
  } catch {
    known = { voices: [], at: Date.now() };
  }
  return known.voices;
}

const VOWELS = ["あかさたなはまやらわがざだばぱゃぁゎ", "いきしちにひみりぎじぢびぴぃ", "うくすつぬふむゆるぐずづぶぷゅぅゔ", "えけせてねへめれげぜでべぺぇ", "おこそとのほもよろをごぞどぼぽょぉ"];
const vowel = (kana: string) => "あいうえお"[VOWELS.findIndex((v) => v.includes(kana.at(-1)!))];
const split = (kana: string) => toHiragana(kana).match(/.[ゃゅょぁぃぅぇぉゎ]?/gu) ?? [];

// Spells long vowels one way, so とうきょう, トーキョー and とおきょお compare equal
function sounds(morae: string[]): string {
  const out: string[] = [];
  for (const m of morae) {
    const before = out.length ? vowel(out.at(-1)!) : "";
    if (m === "ー" || (m === "う" && before === "お") || (m === "い" && before === "え")) out.push(before);
    else out.push(m.replace("を", "お").replace("づ", "ず").replace("ぢ", "じ"));
  }
  return out.join("");
}

// How to say a word: one list of sounds per phrase, each marked high (1) or low (0)
export async function prosody(word: string, reading: string | null): Promise<Mora[][]> {
  const kana = reading || (/^[\u3040-\u30FFー]+$/.test(word) ? word : null);
  const estimate = async (text: string): Promise<Mora[][]> => (await (await engine("/v1/estimate_prosody", { text })).json()).detail;
  if (!kana) return estimate(word);

  const [accent] = (await pitchAccent(word, reading)) ?? [];
  // The engine reads the word itself best, unless it picks another reading: 上手 is じょうず or うわて
  for (const text of new Set([word, kana, toKatakana(kana)])) {
    const phrases = await estimate(text);
    const morae = phrases.flat();
    if (sounds(morae.map((m) => m.hira)) !== sounds(split(kana))) continue;
    if (accent === undefined || accent > morae.length) return phrases;
    return [morae.map((m, i) => ({ ...m, accent: Number(accent === 1 ? i === 0 : i > 0 && (accent === 0 || i < accent)) }))];
  }
  return estimate(kana);
}

const spoken = new Map<string, ArrayBuffer>(); // recent words, oldest first

// Returns WAV audio, or null when no engine is running or natural voices are turned off
export async function speak(word: string, reading: string | null, timeout?: number): Promise<ArrayBuffer | null> {
  const { voice } = await getSettings();
  if (voice === "off") return null;
  const available = await voices();
  const chosen = (available.find((v) => v.id === voice) ?? available[0])?.id;
  if (!chosen) return null;
  const detail = await prosody(word, reading);
  const key = JSON.stringify([chosen, word, detail.map((p) => p.map((m) => [m.hira, m.accent]))]);
  let audio = spoken.get(key);
  if (!audio) {
    const [speakerUuid, style] = chosen.split("/");
    audio = await (await engine("/v1/synthesis", {
      speakerUuid, styleId: Number(style), text: word, prosodyDetail: detail, speedScale: 0.9, volumeScale: 1, pitchScale: 0,
      intonationScale: 1, prePhonemeLength: 0.1, postPhonemeLength: 0.1, outputSamplingRate: 24000,
    }, timeout)).arrayBuffer();
    spoken.set(key, audio);
    if (spoken.size > 200) spoken.delete(spoken.keys().next().value!);
  }
  return audio;
}
