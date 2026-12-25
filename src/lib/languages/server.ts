// What the server does differently for each language. Everything but `packs` is optional: without rules, a language is read
// as words with spaces between them, which are looked up as they are and in the forms its dictionary lists.
import type { Example } from "#lib/server/dict-db.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import type { Pack } from "#lib/server/packs.ts";
import type { EnglishMatch, Entry, FoundWord, Hit, WordPart } from "#lib/server/entries.ts";
import type { WordData } from "#lib/server/lookup.ts";
import type { GrammarPoint } from "./grammar";
import type { Name } from "./japanese/server/names";
import type { Similar } from "./japanese/server/similar";
import { chinese } from "./chinese/server";
import { english } from "./english/server";
import { french } from "./french/server";
import { german } from "./german/server";
import { indonesian } from "./indonesian/server";
import { japanese } from "./japanese/server/index";
import { korean } from "./korean/server";
import { russian } from "./russian/server";
import { spanish } from "./spanish/server";
import { ukrainian } from "./ukrainian/server";

type Card = { word: string; reading: string | null; language: string; translation: string; word_class: string; examples: string[]; id?: string; deck_id?: string; entry_id?: number };

export interface Character { literal: string; meanings: string; readings: string; grade?: number | null; strokes?: number | null; written?: { label: string; characters: string[] }[] } // `written`: the same character in another way of writing
export interface CharacterWord { id: number; word: string; reading: string | null; level?: number | null; translation: string }

export type Arranged = Pick<Entry, "word" | "reading" | "jlpt" | "word_class" | "senses" | "rank">;

export interface LanguageRules {
  packs: Pack[]; // its dictionaries
  samples?: string; // twelve everyday words, for the deck to try in the public preview: much the same things in every language
  parsers?: Record<string, Parser>; // for files in a format of their own, by the name of the format
  textFiles?: string[]; // the formats that don't come as .gz

  // Looking up
  baseForm?(word: string, guess: boolean, typed?: boolean): Promise<string | null>; // the word to look up: 潤んだ → 潤む. Only with `guess` may it be uncertain. `typed` when someone looks it up, and not when it comes from a list
  sentences?(word: string, lang: string): Promise<Example[]>; // example sentences for a word without one, where words aren't separated by spaces
  arrange?<T extends Arranged>(form: string, entries: T[]): T[]; // the entries of a form, the likeliest and its everyday meaning first
  heading?(base: string, word: string): string; // how to show the word someone typed: つち as 土
  isPhrase?(text: string): Promise<boolean>; // several words in a list that belong together, though the dictionary lists them otherwise
  related?(word: string, base: string): Promise<Pick<WordData, "own_entry" | "form_of">>; // what else the typed form is
  explain?(senses: string[]): Promise<string[]>; // completes meanings that only point to another word
  parts?(word: string, suggestions: string[]): Promise<WordPart[]>; // the words inside one the dictionary doesn't have
  alike?(typed: string, word: string): Promise<FoundWord[]>; // words that are easily confused with it
  similar?(entryId: number, reading: string | null, word: string): Promise<Similar>;
  soundsLike?(word: string, forms: string[]): Promise<Set<string>>; // which of these a typo of the word may have meant
  neighbours?(words: string[]): Promise<string[]>; // words to discover beside these
  names?: { find(text: string): Promise<Name[]>; card(name: Name): Omit<WordData, "others"> };

  // Searching
  searchTyped?(query: string, guess?: boolean): Promise<EnglishMatch[]>; // words typed in Latin letters: neko, privet. `guess` when it means nothing in English
  glossBreak?: string; // what separates the words of one meaning, if not also a comma
  commonness?(words: string[]): Promise<number[]>; // extra points for common words, if the dictionary doesn't mark them

  // Showing
  present?(card: Card): Promise<object>; // the card with what the screen shows beside it
  conjugation?(card: { word: string; reading: string | null; word_class: string; entry_id?: number }): Promise<object[] | null>;
  hint?(word: string): Promise<string | null>; // a memory aid
  marksCommon?: boolean; // its dictionary says which words are common
  difficulty?(word: string, common: boolean): Promise<string>; // of a word without a level
  levelSpelling?(word: string): string; // how the list with its levels spells a word
  grammar?: GrammarPoint[];
  annotate?(text: string): Promise<{ t: string; click: boolean }[]>; // a sentence in words, with the readings above them
  characters?: { info(text: string): Promise<Character[]>; words(literal: string): Promise<CharacterWord[]> }; // the Han characters in a text, and common words with one
  speak?(word: string, reading: string | null): Promise<ArrayBuffer | null>; // a natural voice, if this computer has one

  // Reading text
  segment?(texts: string[]): Promise<string[][]>; // splits text without spaces
  wordsIn?(text: string): Promise<string[]>; // the words of a sentence as the dictionary lists them, where they can't be told by their spaces
  joinWords?(sentence: string, words: { text: string; index: number }[]): Promise<{ text: string; base?: string }[]>; // puts words together that belong together
  findWords?(sentences: string[]): Promise<Hit[]>; // the dictionary words in a text
  contentWords?(texts: string[]): Promise<string[]>; // the words worth looking up in example sentences
  findInSentence?(text: string, word: string, reading: string | null): Promise<[at: number, surface: string, reading?: string] | null>;
  shortWords?: boolean; // words of three letters or fewer are worth looking up too
  attachedEndings?: boolean; // endings follow the word directly, so it can be part of a longer one in a sentence
  splitReading?(typed: string): [word: string, reading: string] | null; // a list can say which reading is meant
  guessReading?(word: string): Promise<string | null>;

  // Installing its Wiktionary
  wiktionary?: WiktionaryRules;
}

export interface WiktionaryRules {
  spelling?(word: string): string; // as people type it
  kind?(e: any): string; // its part of speech, where the dictionary's label is wrong
  rareLast?: boolean; // rare, old and dialect meanings come after the others
  keepsName?(e: any): boolean; // names are left out, except these
  formMeaning?(pos: string, gloss: string, base: string): string | null; // what a form means itself. Others only lead to the word they come from
  ownMeaning?: RegExp; // forms whose description is a meaning worth showing: "female equivalent of siswa"
  gloss?(text: string): string; // a meaning written another way
  onlyAnother?(gloss: string): string | null; // the word that this is only a spelling of
  hiddenLabel?: RegExp;
  plainMeaning?(word: string, pos: string): string | undefined; // the everyday meaning, where the dictionary's first is odd
  forms?(e: any, word: string): any[]; // the listed forms to use
  formsOfForms?: boolean; // forms have forms of their own: devenu, of devenir, has devenue
  isSplitForm?(pos: string, form: string, word: string): boolean; // forms with a space worth keeping: steht auf
  notForms?: Set<string>; // listed as a form of another word by mistake
  reading?(e: any, ipa: string | null): string | null;
  rank?(word: string, pos: string, senses: string[], entry: { form: boolean; name: boolean }): number; // below 0 comes first
}

const RULES: Record<string, LanguageRules> = {
  Japanese: japanese, Chinese: chinese, Korean: korean, Indonesian: indonesian, German: german, French: french, Spanish: spanish, Ukrainian: ukrainian, Russian: russian, English: english,
};
const NONE: LanguageRules = { packs: [] };
export const rules = (language: string): LanguageRules => RULES[language] ?? NONE;
