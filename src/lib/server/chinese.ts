// Splits Chinese text into dictionary words.
import { getDictDB } from "./dictionaries";

const MAX_WORD = 8;
const MAX_JOIN = 3;
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });

export async function segmentChinese(texts: string[]): Promise<string[][]> {
  const segments = texts.map((t) => (t.match(/\p{Script=Han}+/gu) ?? []).flatMap((run) => [...segmenter.segment(run)].map((s) => s.segment)));
  // Segments the dictionary doesn't have (很好) are split into the longest words it does have
  const candidates = new Set<string>();
  for (const s of segments.flat()) {
    const chars = [...s];
    chars.forEach((_, i) => { for (let n = 1; n <= MAX_WORD && i + n <= chars.length; n++) candidates.add(chars.slice(i, i + n).join("")); });
  }
  // and neighbours that form one word (图书 + 馆) are joined
  for (const list of segments) list.forEach((_, i) => { for (let n = 2; n <= MAX_JOIN && i + n <= list.length; n++) candidates.add(list.slice(i, i + n).join("")); });
  const known = await existing([...candidates]);
  const joined = segments.map((list) => {
    const out: string[] = [];
    for (let i = 0; i < list.length;) {
      let n = Math.min(MAX_JOIN, list.length - i);
      while (n > 1 && !known.has(list.slice(i, i + n).join(""))) n--;
      out.push(list.slice(i, i + n).join(""));
      i += n;
    }
    return out;
  });
  return joined.map((list) => list.flatMap((s) => {
    if (known.has(s)) return [s];
    const chars = [...s];
    const out: string[] = [];
    for (let i = 0; i < chars.length;) {
      let n = Math.min(MAX_WORD, chars.length - i);
      while (n > 1 && !known.has(chars.slice(i, i + n).join(""))) n--;
      out.push(chars.slice(i, i + n).join(""));
      i += n;
    }
    return out;
  }));
}

async function existing(forms: string[]): Promise<Set<string>> {
  const db = await getDictDB();
  const found = new Set<string>();
  for (let i = 0; i < forms.length; i += 500) {
    const chunk = forms.slice(i, i + 500);
    const { rows } = await db.execute({
      sql: `SELECT DISTINCT form FROM forms WHERE language='Chinese' AND form IN (${chunk.map(() => "?").join(",")})`,
      args: chunk,
    });
    for (const r of rows) found.add(String(r.form));
  }
  return found;
}
