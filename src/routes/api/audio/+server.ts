import { detectLanguage } from "#lib/server/lookup.ts";
import { speak } from "#lib/server/voice.ts";

export async function GET({ url }) {
  const word = url.searchParams.get("word") ?? "";
  const lang = url.searchParams.get("lang") ?? (await detectLanguage(word));
  const reading = url.searchParams.get("reading") ?? "";
  if (!word) return new Response("missing word", { status: 400 });

  // The browser asks for the natural voice first, then tries its own voices, then the online one below
  if (url.searchParams.has("natural")) {
    const audio = await speak(word, reading || null).catch((e) => { console.error("[voice]", e.message); return null; });
    if (!audio) return new Response("no natural voice", { status: 404 });
    return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  }

  // For Japanese: send hiragana reading to TTS, not kanji
  const langCode: Record<string, string> = { Japanese: "ja", Korean: "ko", Chinese: "zh-CN", Russian: "ru", English: "en", French: "fr", Spanish: "es", Indonesian: "id", German: "de" }; // prettier-ignore
  const tl = langCode[lang] ?? "ja";

  // Use reading (hiragana) for Japanese TTS so it pronounces correctly
  const ttsText = lang === "Japanese" && reading ? reading : word;

  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(ttsText)}&tl=${tl}&client=gtx&ttsspeed=0.85`;
  try {
    const res = await fetch(ttsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return new Response("audio unavailable", { status: 502 });
    return new Response(await res.arrayBuffer(), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public,max-age=86400",
      },
    });
  } catch {
    return new Response("audio unavailable", { status: 502 });
  }
}
