// How a language is written: its letters and sounds, which each language lists in a file of its own.
// Each line: letter | how it sounds | example=meaning
export interface Letter { letter: string; sound: string; word?: string; meaning?: string; name?: string; tones?: { word: string; sound: string }[] } // the voice reads the word, or the name of the letter
export interface LetterTable {
  title: string;
  about?: string;
  columns?: number; // a grid of single letters
  heads?: { columns: string[]; rows: string[] }; // a grid with names at the top and on the left: 가 is ㄱ + ㅏ
  compact?: boolean; // small, as for a whole alphabet
  letters: (Letter | null)[];
}
export interface Writing {
  menu: string; // in the menu: "Kanji", "Alphabet"
  title: string; // above the letters
  intro?: string;
  scripts?: { name: string; write: (letters: string) => string }[]; // the same letters in several sets: hiragana, katakana
  strokes?: boolean; // the add-on with stroke order has them
  tables: LetterTable[];
}

// Headwords and texts for learners mark the stress with a combining accent that nobody types
export const unstressed = (text: string) => text.replace(/(?<=[\u0400-\u04FF])[\u0300\u0301]/g, "");

export const letters = (lines: string): Letter[] => lines.trim().split("\n").map((line) => {
  const [letter, sound, example = ""] = line.split("|"), [word, meaning] = example.split("=");
  return { letter, sound, ...(word && { word, meaning }) };
});

// "B|bé|bay; C|cé|say": a letter, its name in the language and how that sounds
export const alphabet = (list: string): LetterTable => ({
  title: "The alphabet", about: "All letters in order, with their names. Press one to hear its name.", compact: true,
  letters: list.trim().split(/;\s+/).map((item) => {
    const [capital, name, sound] = item.split("|"), small = capital.toLowerCase();
    return { letter: small === capital ? capital : `${capital} ${small}`, sound, ...(name && { name }) };
  }),
});
