// "hao3" → "hǎo"
export function toneMark(syllable: string): string {
  const m = syllable.replace(/u:/g, "ü").replace(/U:/g, "Ü").match(/^([a-zü]+)([1-5])$/i);
  if (!m) return syllable;
  const [, s, tone] = m;
  if (tone === "5") return s;
  const at = /[ae]/i.test(s) ? s.search(/[ae]/i) : /ou/i.test(s) ? s.search(/o/i) : s.search(/[aeiouü](?!.*[aeiouü])/i);
  if (at < 0) return s;
  const mark = ["\u0304", "\u0301", "\u030C", "\u0300"][Number(tone) - 1];
  return (s.slice(0, at + 1) + mark + s.slice(at + 1)).normalize("NFC");
}
