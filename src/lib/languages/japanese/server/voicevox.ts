// Japanese speech from a VOICEVOX engine (https://voicevox.hiroshiba.jp), which also runs on small Linux servers.
// VOICEVOX_URL says where it is. VOICEVOX_STYLE keeps to one voice, by the number the engine gives it: 3 is ずんだもん.
import { toHiragana } from "../romaji";
import { wayToSay } from "./sounds";
import type { Voice } from "./voice";

interface Mora { text: string }
interface Phrase { moras: Mora[]; accent: number; pause_mora: Mora | null; is_interrogative: boolean }

const base = () => (process.env.VOICEVOX_URL ?? "").replace(/\/$/, "");

async function engine(path: string, query: Record<string, string | number> = {}, body?: object, timeout = 20_000): Promise<Response> {
  const asks = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${base()}${path}?${asks}`, {
    signal: AbortSignal.timeout(timeout),
    method: path === "/speakers" ? "GET" : "POST",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`VOICEVOX: ${res.status}`);
  return res;
}

const SINGING = ["singing_teacher", "frame_decode", "sing"]; // the other types speak: talk, and streaming_talk in newer versions
let missing = "";

export async function voicevoxVoices(): Promise<Voice[]> {
  if (!base()) return [];
  const speakers = await (await engine("/speakers", {}, undefined, 1500)).json(), only = process.env.VOICEVOX_STYLE;
  const all: (Voice & { style: string })[] = speakers.flatMap((s: any) => s.styles.filter((t: any) => !SINGING.includes(t.type))
    .map((t: any) => ({ id: `voicevox/${t.id}`, name: `${s.name} (${t.name})`, credit: `VOICEVOX:${s.name}`, style: String(t.id) })));
  const chosen = all.filter((v) => !only || v.style === only.trim());
  if (all.length && !chosen.length && missing !== only) {
    missing = only!;
    console.error(`[voice] VOICEVOX has no voice number ${only}. It has: ${all.map((v) => `${v.style} ${v.name}`).join(", ")}`);
  }
  return chosen.map(({ style, ...voice }) => voice);
}

const MOST = 6; // words waiting: after that, the browser's own voice is quicker
let line: Promise<unknown> = Promise.resolve(), waiting = 0;

export async function voicevoxSpeak(word: string, reading: string | null, id: string, timeout?: number): Promise<ArrayBuffer | null> {
  if (waiting >= MOST) return null;
  waiting++;
  const turn = line.then(async () => {
    const speaker = id.split("/")[1];
    const { phrases, accent } = await wayToSay<Phrase>(word, reading, async (text) => (await engine("/accent_phrases", { text, speaker }, undefined, timeout)).json(), (p) => p.moras.map((m) => toHiragana(m.text)));
    const moras = phrases.flatMap((p) => p.moras);
    if (!moras.length) return null;
    // VOICEVOX counts from 1, and gives a word whose pitch never falls the number of its last sound
    const accent_phrases = accent === undefined ? phrases
      : await (await engine("/mora_data", { speaker }, [{ moras, accent: accent || moras.length, pause_mora: null, is_interrogative: false }], timeout)).json();
    return (await engine("/synthesis", { speaker }, {
      accent_phrases, speedScale: 0.9, pitchScale: 0, intonationScale: 1, volumeScale: 1, prePhonemeLength: 0.1, postPhonemeLength: 0.1, outputSamplingRate: 24000, outputStereo: false,
    }, timeout)).arrayBuffer();
  }).finally(() => { waiting--; });
  line = turn.catch(() => {}); // the next one goes on after a failure
  return turn;
}

// The first word loads the voice, which takes a small server a while, so say one before anyone asks.
// The engine can start long after Kotobako: its download is large.
export async function startVoicevox(every = 5000) {
  if (!base()) return;
  for (let tries = 0; ; tries++) {
    const [voice] = await voicevoxVoices().catch(() => []);
    if (voice) {
      const from = Date.now();
      await voicevoxSpeak("あ", null, voice.id, 180_000);
      return console.log(`[voice] ${voice.credit} is ready, after ${Math.round((Date.now() - from) / 1000)} s`);
    }
    if (tries === 3) console.log(`[voice] No VOICEVOX voice at ${base()} yet. Until then, browsers use their own voices.`);
    await new Promise((r) => setTimeout(r, every).unref());
  }
}
