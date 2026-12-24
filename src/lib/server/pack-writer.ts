// Collects what is read from a dictionary file and writes it in batches.
import type { InValue, Transaction } from "@libsql/client";
import { language } from "#lib/languages/index.ts";
import { toHiragana } from "#lib/languages/japanese/romaji.ts";
import type { Example, Stroke } from "./dict-db";
import type { Pack } from "./packs";

export interface NewEntry {
  word: string;
  wordClass: string;
  common?: boolean;
  senses: string[];
  labels?: string[]; // when each meaning is used: "slang, UK"
  examples?: Example[];
  forms: { form: string; rank: number; reading: string | null }[];
  jlpt?: number;
}

export class PackWriter {
  entries = 0;
  pending = 0;
  line = 0; // of the file being read
  level = 0; // of the word list being read
  levels = new Map<string, number>(); // JMdict id → JLPT level
  get language() {
    return this.pack.language;
  }
  plain = new Set<string>(); // words that were given their everyday meaning
  tags: Record<string, string> = {}; // JMdict's short codes → what they mean
  private rows: Record<string, InValue[][]> = { entries: [], forms: [], inflections: [], kanji: [], pitch: [], conjugations: [], readings: [], strokes: [], parts: [], synonyms: [], contrasts: [], links: [], names: [], explanations: [], levels: [], sentences: [], sentence_words: [], "glosses(rowid, senses)": [] };
  constructor(
    private tx: Transaction,
    private pack: Pack,
    private lastId: number,
    private onEntries: (n: number) => void,
  ) {}

  private push(table: string, row: InValue[]) {
    this.rows[table].push(row);
    this.pending++;
  }
  entry(e: NewEntry) {
    const { id: pack, language: lang } = this.pack;
    const { explainsItself } = language(this.pack.language);
    const id = ++this.lastId;
    this.entries++;
    const plain = e.senses.slice(0, 8);
    const senses = plain.map((s, i) => (e.labels?.[i] ? `(${e.labels[i]}) ${s}` : s));
    // Searching by meaning leaves the labels out: "music" would match every word about music
    if (!explainsItself) this.push("glosses(rowid, senses)", [id, JSON.stringify(plain)]);
    this.push("entries", [id, pack, lang, e.word, e.wordClass, e.common ? 1 : 0,
      JSON.stringify(senses), JSON.stringify((e.examples ?? []).slice(0, 4)), e.jlpt ?? null]);
    for (const f of e.forms) this.push("forms", [lang, f.form, f.rank, id, f.reading, pack]);
  }
  inflection(form: string, lemma: string) {
    if (form !== lemma) this.push("inflections", [this.pack.language, form, lemma, this.pack.id]);
  }
  kanji(literal: string, grade: number | null, meanings: string[], readings: string[], strokes: number | null) {
    this.push("kanji", [literal, grade, meanings.join(", "), readings.join("、"), this.pack.id, strokes]);
  }
  name(word: string, reading: string, kinds: string[], meaning: string) {
    this.push("names", [word, reading, toHiragana(reading), kinds.join(","), meaning, this.pack.id]);
  }
  explanation({ word, kind, ...data }: { word: string; kind: string; senses: { text: string }[]; [key: string]: unknown }) {
    if (data.senses.length) this.entries++;
    this.push("explanations", [word, kind, JSON.stringify(data), this.pack.id]);
  }
  pitch(word: string, reading: string, accents: number[]) {
    this.entries++;
    this.push("pitch", [word, reading, JSON.stringify(accents), this.pack.id]);
  }
  conjugation(word: string, reading: string, wordClass: string, kind: string, rank: number) {
    this.push("conjugations", [word, toHiragana(reading), wordClass, kind, rank, this.pack.id]);
  }
  // The level a list gives a word; a word listed twice has the easier one
  private graded = new Set<string>();
  grade(word: string, level: number | undefined, place: number | null = null) {
    if (!level || !word) return;
    if (!this.graded.has(word)) this.entries++;
    this.graded.add(word);
    this.push("levels", [this.pack.language, word, level, place, this.pack.id]);
  }
  // Its place in a list of the words used most
  used(word: string, place: number) {
    this.push("levels", [this.pack.language, word, null, place, this.pack.id]);
  }
  // For the entry added last
  readings(word: string, readings: string[]) {
    for (const reading of readings) this.push("readings", [word, reading, this.lastId, this.pack.id]);
  }
  // For the entry added last
  link(kind: "related" | "antonym", word: string, reading: string | null) {
    this.push("links", [this.lastId, kind, word, reading, this.pack.id]);
  }
  sense = { word: "", reading: "", uses: [] as { synset: string; count: number; confidence: number }[] }; // the word being read from WordNet
  synonyms() {
    const { word, reading, uses } = this.sense;
    // Half a use each, so meanings never met in WordNet's sample texts still count a little
    const total = uses.reduce((n, u) => n + u.count + 0.5, 0);
    for (const u of uses) this.push("synonyms", [word, reading || toHiragana(word), u.synset, ((u.count + 0.5) / total) * u.confidence, this.pack.id]);
    if (uses.length) this.entries++;
    this.sense = { word: "", reading: "", uses: [] };
  }
  synset = ""; // the meaning being read from WordNet
  contrast(opposite: string) {
    this.push("contrasts", [this.synset, opposite, this.pack.id]);
  }
  drawing = { literal: "", paths: [] as Stroke[] }; // the character being read from the stroke file
  private drawn = new Set<string>();
  // Where several files draw a character, the first one counts
  strokes() {
    if (this.drawing.literal && this.drawing.paths.length && !this.drawn.has(this.drawing.literal)) {
      this.drawn.add(this.drawing.literal);
      this.entries++;
      this.push("strokes", [this.pack.language, this.drawing.literal, JSON.stringify(this.drawing.paths), this.pack.id]);
    }
    this.drawing = { literal: "", paths: [] };
  }
  private said = new Set<string>();
  lastSentence = 0;
  pairs = new Map<string, string>(); // sentences to choose from, with their translation
  sentence(text: string, en: string, words: string[] = []) {
    if (this.said.has(text)) return; // with another translation
    this.said.add(text);
    this.entries++;
    this.push("sentences", [this.pack.language, text, en, this.pack.id, ++this.lastSentence]);
    for (const word of words) this.push("sentence_words", [this.pack.language, word, this.lastSentence, this.pack.id]);
  }
  parts(literal: string, parts: string[]) {
    for (const part of new Set(parts)) this.push("parts", [literal, part, this.pack.id]);
  }
  async flush() {
    for (const [table, rows] of Object.entries(this.rows)) {
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const tuple = `(${chunk[0].map(() => "?").join(",")})`;
        await this.tx.execute({ sql: `INSERT INTO ${table} VALUES ${chunk.map(() => tuple).join(",")}`, args: chunk.flat() });
      }
      this.rows[table] = [];
    }
    this.pending = 0;
    this.onEntries(this.entries);
    // The SQLite driver is synchronous: let the server answer other requests between batches
    await new Promise((r) => setImmediate(r));
  }
}

// Reads one line of a dictionary file
export type Parser = (line: string, w: PackWriter) => void;
