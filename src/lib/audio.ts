// Pronunciation: the device's own voice when it has one, otherwise online audio.
const TAGS: Record<string, string> = {
  Japanese: "ja", Korean: "ko", Chinese: "zh", Russian: "ru", English: "en", French: "fr", Spanish: "es",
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

export function stopAudio() {
  current?.pause();
  current = null;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

// Resolves when playback ends; rejects when no audio is available
export async function playWord(word: string, lang: string, reading = ""): Promise<void> {
  stopAudio();
  // The reading settles how kanji are pronounced
  const text = (lang === "Japanese" && reading ? reading : word).replace(/（.*?）|〜/g, " ").trim(); // grammar cards: 〜そうだ（様子）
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
  const audio = new Audio(`/api/audio?word=${encodeURIComponent(text)}&lang=${encodeURIComponent(lang)}`);
  current = audio;
  await new Promise<void>((resolve, reject) => {
    audio.onended = audio.onpause = () => resolve();
    audio.onerror = () => reject(new Error("Audio unavailable"));
    audio.play().catch(reject);
  });
}
