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

// "Péng you" → "péngyou", with v for ü and the marks as separate characters
export const joined = (pinyin: string) => pinyin.toLowerCase().normalize("NFD").replace(/u\u0308/g, "v").replace(/[^a-z\u0300\u0301\u0304\u030C]/g, "");
export const withoutTones = (pinyin: string) => pinyin.replace(/[\u0300\u0301\u0304\u030C]/g, "");
export const typedPinyin = (typed: string) => joined(typed.replace(/u:|v/gi, "ü").replace(/[a-zü]+[1-5]/gi, toneMark)); // peng2you3 too

// Whether the tones that were typed are those of the reading: pengyou and péngyǒu are fine for péng you, pěngyou isn't
export function sameTones(typed: string, reading: string): boolean {
  const letters = (s: string) => s.match(/[a-z][\u0300\u0301\u0304\u030C]?/g) ?? [], own = letters(joined(reading)), long = own.some((l) => l.length > 1);
  return letters(typed).every((l, i) => l.length === 1 || l === own[i] || (long && own[i]?.length === 1));
}

export function samePinyin(answer: string, reading: string): boolean {
  const typed = typedPinyin(answer);
  return typed !== "" && withoutTones(typed) === withoutTones(joined(reading)) && sameTones(typed, reading);
}
