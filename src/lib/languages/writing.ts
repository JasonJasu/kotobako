// How a language is written: its letters and sounds, which each language lists in a file of its own.
// Each line: letter | how it sounds | example=meaning
export interface Letter { letter: string; sound: string; word?: string; meaning?: string }
export interface LetterTable { title: string; about?: string; columns?: number; letters: (Letter | null)[] } // with `columns` it is a grid of single letters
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
