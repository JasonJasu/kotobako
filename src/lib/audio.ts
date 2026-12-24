import { record } from "./activity";

// Pronunciation: the natural Japanese voice when its engine runs, then the device's own voice, then online audio.
const TAGS: Record<string, string> = {
  Japanese: "ja", Korean: "ko", Chinese: "zh", Russian: "ru", English: "en", French: "fr", Spanish: "es", Indonesian: "id", German: "de",
};
let current: HTMLAudioElement | null = null;

async function deviceVoice(lang: string): Promise<SpeechSynthesisVoice | undefined> {
  if (!("speechSynthesis" in window)) return;
  let voices = speechSynthesis.getVoices();
  if (!voices.length) {
    // Browsers load the list in the background
    await new Promise((r) => {
      speechSynthesis.addEventListener("voiceschanged", r, { once: true });
      setTimeout(r, 400);
    });
    voices = speechSynthesis.getVoices();
  }
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(TAGS[lang] ?? "ja"));
  return matching.find((v) => v.localService) ?? matching[0];
}

let stops = 0;
export function stopAudio() {
  stops++;
  current?.pause();
  current = null;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

// Resolves when playback ends; rejects when no audio is available
export async function playWord(word: string, lang: string, reading = ""): Promise<void> {
  await play(word, lang, reading);
  record({ kind: "listen", detail: word, language: lang });
}

// The same, but not part of the activity record
export async function play(word: string, lang: string, reading = ""): Promise<void> {
  stopAudio();
  const stopped = stops;
  // The reading settles how kanji are pronounced
  const clean = (s: string) => s.replace(/（.*?）|〜/g, " ").trim(); // grammar cards: 〜そうだ（様子）
  const text = clean(lang === "Japanese" && reading ? reading : word);
  if (lang === "Japanese") {
    try {
      return await playUrl(`/api/audio?natural&lang=Japanese&word=${encodeURIComponent(clean(word))}&reading=${encodeURIComponent(clean(reading))}`);
    } catch {
      if (stopped !== stops) return; // another word started meanwhile
    }
  }
  const voice = await deviceVoice(lang);
  if (voice) {
    return new Promise((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.9;
      u.onend = () => resolve();
      u.onerror = (e) => (e.error === "canceled" || e.error === "interrupted" ? resolve() : reject(new Error(e.error)));
      speechSynthesis.speak(u);
    });
  }
  await playUrl(`/api/audio?word=${encodeURIComponent(text)}&lang=${encodeURIComponent(lang)}`);
}

async function playUrl(url: string) {
  const audio = new Audio(url);
  current = audio;
  await new Promise<void>((resolve, reject) => {
    audio.onended = audio.onpause = () => resolve();
    audio.onerror = () => reject(new Error("Audio unavailable"));
    audio.play().catch(reject);
  });
}
