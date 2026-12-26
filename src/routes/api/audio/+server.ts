import { detectLanguage } from "#lib/server/lookup.ts";
import { language } from "#lib/languages/index.ts";
import { rules } from "#lib/languages/server.ts";
import { onlineSpeech } from "#lib/server/online-voice.ts";
import { PREVIEW } from "#lib/server/preview.ts";
import { PUBLIC } from "#lib/server/user.ts";

export async function GET({ url }) {
  const word = url.searchParams.get("word") ?? "";
  const lang = url.searchParams.get("lang") ?? (await detectLanguage(word));
  const reading = url.searchParams.get("reading") ?? "";
  if (!word) return new Response("missing word", { status: 400 });

  // The browser asks for the natural voice first, then tries its own voices, then the online one below
  if (url.searchParams.has("natural")) {
    const audio = await rules(lang).speak?.(word, reading || null).catch((e) => { console.error("[voice]", e.message); return null; });
    if (!audio) return new Response("no natural voice", { status: 404 });
    return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": PREVIEW ? "public,max-age=86400" : "no-store" } });
  }

  // The reading settles how kanji are pronounced
  const audio = await onlineSpeech(language(lang).readings && reading ? reading : word, lang);
  if (!audio) return new Response("audio unavailable", { status: PUBLIC ? 404 : 502 });
  return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public,max-age=86400" } });
}
