// Anki's plain text format: https://docs.ankiweb.net/importing/text-files.html
export const FIELDS = ["word", "reading", "meaning", "translation", "example", "notes"] as const;
export type Field = (typeof FIELDS)[number];
export type AnkiCard = Partial<Record<Field, string>>;

const SEPARATORS: Record<string, string> = { tab: "\t", comma: ",", semicolon: ";", pipe: "|", colon: ":", space: " " };

export function toAnki(cards: { word: string; reading: string | null; meaning: string | null; translation: string | null; examples: string[]; notes?: string | null }[]): string {
  const cell = (v: string | null) => {
    const html = (v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
    return /["#]/.test(html) ? `"${html.replace(/"/g, '""')}"` : html;
  };
  return ["#separator:tab", "#html:true", "#columns:Word\tReading\tMeaning\tTranslation\tExample\tNotes",
    ...cards.map((c) => [c.word, c.reading, c.meaning, c.translation, c.examples.join("\n\n"), c.notes ?? null].map(cell).join("\t"))].join("\n") + "\n";
}

export interface ParsedAnki { columns: string[]; rows: string[][]; guess: (Field | "")[] }

export function parseAnki(text: string): ParsedAnki {
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  let separator = "";
  let columns: string[] = [];
  const skip = new Set<number>(); // tags, note type, deck and id columns
  while (text.startsWith("#")) {
    const end = text.indexOf("\n");
    const line = text.slice(1, end < 0 ? undefined : end);
    text = end < 0 ? "" : text.slice(end + 1);
    const [, key, value] = line.match(/^([^:]+):(.*)$/s) ?? [];
    if (key === "separator") separator = SEPARATORS[value.toLowerCase()] ?? value;
    else if (key === "columns") columns = value.split(separator || "\t");
    else if (/^(tags|deck|notetype|guid) column$/.test(key ?? "")) skip.add(Number(value) - 1);
  }
  if (!separator) {
    const first = text.split("\n", 1)[0];
    separator = ["\t", ";", ","].find((s) => first.includes(s)) ?? "\t";
  }
  const all = parseRows(text, separator).filter((r) => r.some((c) => c.trim()));
  const width = Math.max(0, ...all.map((r) => r.length));
  const used = Array.from({ length: width }, (_, i) => i).filter((i) => !skip.has(i));
  const rows = all.map((r) => used.map((i) => cleanHtml(r[i] ?? "")));
  const names = used.map((i) => columns[i]?.trim() || `Column ${i + 1}`);
  return { columns: names, rows, guess: guessFields(names, rows, columns.length > 0) };
}

function parseRows(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };
export function cleanHtml(s: string): string {
  return s
    .replace(/\[sound:[^\]]*\]/g, "")
    .replace(/<br\s*\/?>|<\/(div|p|li)>/gi, "\n")
    .replace(/<rt>.*?<\/rt>|<[^>]+>/gi, "")
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, e) => ENTITIES[e])
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function guessFields(names: string[], rows: string[][], named: boolean): (Field | "")[] {
  const NAMES: [Field, RegExp][] = [
    ["reading", /reading|kana|furigana|pinyin|pronunc/i], ["example", /example|sentence/i], ["translation", /translation/i], ["notes", /^(my |personal |extra )?notes?$/i],
    ["meaning", /meaning|definition|english|back|gloss/i], ["word", /word|expression|vocab|front|kanji|term/i],
  ];
  const taken = new Set<Field>();
  const guess = names.map((name): Field | "" => {
    const hit = named ? NAMES.find(([f, re]) => re.test(name) && !taken.has(f))?.[0] : undefined;
    if (hit) taken.add(hit);
    return hit ?? "";
  });
  if (!taken.has("word") && names.length) guess[Math.max(0, guess.indexOf(""))] = "word";
  if (!taken.has("meaning")) {
    const kana = (i: number) => rows.slice(0, 20).every((r) => /^[\u3040-\u30FFー\s・]*$/.test(r[i] ?? ""));
    for (let i = 0; i < guess.length; i++) {
      if (guess[i]) continue;
      if (!taken.has("reading") && kana(i)) { guess[i] = "reading"; taken.add("reading"); }
      else { guess[i] = "meaning"; break; }
    }
  }
  return guess;
}

export function toCards({ rows }: ParsedAnki, fields: (Field | "")[]): AnkiCard[] {
  return rows.map((r) => {
    const card: AnkiCard = {};
    fields.forEach((f, i) => { if (f && r[i]) card[f] = card[f] ? `${card[f]}\n${r[i]}` : r[i]; });
    // Furigana in brackets: 食[た]べる → 食べる
    const furigana = card.word?.match(/[\u4E00-\u9FFF]\[([^\]]+)\]/);
    if (card.word && furigana) {
      card.reading ||= card.word.replace(/ ?[\u4E00-\u9FFF々]+\[([^\]]+)\]/g, "$1").trim();
      card.word = card.word.replace(/ ?([\u4E00-\u9FFF々]+)\[[^\]]+\]/g, "$1").trim();
    }
    return card;
  }).filter((c) => c.word);
}
