// The languages Kotobako knows. Each has a folder here:
// index.ts says how it is written, spoken and typed, for the pages; server.ts has its dictionaries and its rules for looking words up.
// To add one, make its folder and list it here and in ./server.ts.
import { chinese } from "./chinese";
import { english } from "./english";
import { french } from "./french";
import { german } from "./german";
import { indonesian } from "./indonesian";
import { japanese } from "./japanese";
import { korean } from "./korean";
import { russian } from "./russian";
import { spanish } from "./spanish";
import { ukrainian } from "./ukrainian";
import type { Levels } from "./levels";
import type { Writing } from "./writing";

export interface Language {
  name: string;
  code: string; // picks the device's voice, and splits text into sentences and words
  writing: Writing; // its letters and sounds
  onlineVoice?: string; // where the code of the online voice differs
  naturalVoice?: boolean; // the voice engine on this computer speaks it
  isTyped?: (text: string, deck: string) => boolean; // looked up in this language even while a deck in another one is chosen
  latin?: boolean; // written in Latin letters, so what is typed may also be English
  font?: string; // for its words, where the Japanese font lacks some of its characters
  unspaced?: boolean; // written without spaces between words
  letters?: RegExp; // letters that tell it from other languages
  sharedLetters?: RegExp; // letters it shares with one: words that one doesn't have are looked up in this
  accents?: RegExp; // the same, for languages in Latin letters
  pieces?: RegExp; // cuts text into likely words, where the dictionary hasn't done so; those with `letters` in them can be clicked
  explainsItself?: boolean; // its dictionary explains words in the same language
  readings?: boolean; // a word can be read in several ways: each is a card of its own, and is what the voice reads
  levels?: Levels; // how hard its words are, once a dictionary add-on that knows is installed
  characters?: string; // what its Han characters are called, if it is written with them
  strokes?: boolean; // an add-on knows how its characters are written
  parts?: boolean; // an add-on knows which parts they are made of
  grammarLevels?: [level: number, name: string][]; // of its grammar points, easiest first
  grammarHint?: string; // what can be typed to search them
  searchHint?: string; // what can be typed in the search box
  answerHint?: string; // how an answer can be typed
  cardLabels?: { meaning: string; explanation: string; examples: string }; // on the back of a card, if not in English
  normalAnswer?: (typed: string) => string; // makes spellings that count as the same the same
  otherAnswers?: (typed: string) => (string | null)[]; // what else the typed text may stand for
  accentsOptional?: boolean; // an answer without its accents counts, and the card shows the right spelling
  sameAnswer?: (typed: string, accepted: string) => boolean; // whether it counts, though it's written differently: pengyou for péng you
}

const ALL: Language[] = [japanese, chinese, korean, indonesian, german, french, spanish, ukrainian, russian, english];
export const LANGUAGES = ALL.map((l) => l.name);
const BY_NAME = new Map(ALL.map((l) => [l.name, l]));
export const language = (name: string): Partial<Language> => BY_NAME.get(name) ?? {};

const level = (lang: string, n: number | null) => language(lang).levels?.list.find(([l]) => l === n);
export const levelName = (lang: string, n: number | null) => level(lang, n)?.[1] ?? null;
export const levelDifficulty = (lang: string, n: number | null) => level(lang, n)?.[2];

// The language that text is in, by its letters
export const byLetters = (text: string) => ALL.find((l) => l.letters?.test(text))?.name;
export const byAccents = (text: string) => ALL.findLast((l) => l.accents?.test(text))?.name;
