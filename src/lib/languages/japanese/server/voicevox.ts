// Japanese speech from a VOICEVOX engine (https://voicevox.hiroshiba.jp), which also runs on small Linux servers.
// VOICEVOX_URL says where it is. VOICEVOX_STYLE keeps to one voice, by the number the engine gives it: 2 is 四国めたん.
import { toHiragana } from "../romaji";
import { wayToSay } from "./sounds";
import type { Voice } from "./voice";

interface Mora { text: string }
interface Phrase { moras: Mora[]; accent: number; pause_mora: Mora | null; is_interrogative: boolean }

const base = () => (process.env.VOICEVOX_URL ?? "").replace(/\/$/, "");

async function engine(path: string, query: Record<string, string | number> = {}, body?: object, timeout = 5000): Promise<Response> {
  const asks = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${base()}${path}?${asks}`, {
    signal: AbortSignal.timeout(timeout),
    method: path === "/speakers" ? "GET" : "POST",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`VOICEVOX: ${res.status}`);
  return res;
}

export async function voicevoxVoices(): Promise<Voice[]> {
  if (!base()) return [];
  const speakers = await (await engine("/speakers", {}, undefined, 1500)).json(), only = process.env.VOICEVOX_STYLE;
  return speakers.flatMap((s: any) => s.styles.filter((t: any) => (t.type ?? "talk") === "talk" && (!only || String(t.id) === only)) // others can only sing
    .map((t: any) => ({ id: `voicevox/${t.id}`, name: `${s.name} (${t.name})`, credit: `VOICEVOX:${s.name}` })));
}

const MOST = 6; // words waiting: after that, the browser's own voice is quicker
let line: Promise<unknown> = Promise.resolve(), waiting = 0;

export async function voicevoxSpeak(word: string, reading: string | null, id: string, timeout = 10_000): Promise<ArrayBuffer | null> {
  if (waiting >= MOST) return null;
  waiting++;
  const turn = line.then(async () => {
    const speaker = id.split("/")[1];
    const { phrases, accent } = await wayToSay<Phrase>(word, reading, async (text) => (await engine("/accent_phrases", { text, speaker })).json(), (p) => p.moras.map((m) => toHiragana(m.text)));
    const moras = phrases.flatMap((p) => p.moras);
    if (!moras.length) return null;
    // VOICEVOX counts from 1, and gives a word whose pitch never falls the number of its last sound
    const accent_phrases = accent === undefined ? phrases
      : await (await engine("/mora_data", { speaker }, [{ moras, accent: accent || moras.length, pause_mora: null, is_interrogative: false }])).json();
    return (await engine("/synthesis", { speaker }, {
      accent_phrases, speedScale: 0.9, pitchScale: 0, intonationScale: 1, volumeScale: 1, prePhonemeLength: 0.1, postPhonemeLength: 0.1, outputSamplingRate: 24000, outputStereo: false,
    }, timeout)).arrayBuffer();
  }).finally(() => { waiting--; });
  line = turn.catch(() => {}); // the next one goes on after a failure
  return turn;
}
