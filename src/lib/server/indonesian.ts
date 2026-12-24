// Indonesian builds words with prefixes and endings: buku → bukunya, kirim → mengirimkan. The dictionary has only some of them.

const VOWEL = /^[aeiou]/;

// me- and pe- change with the first letter of the word, which may disappear: tulis → menulis, sapu → menyapu
function withoutNasal(rest: string): string[] {
  if (rest.startsWith("ny")) return ["s" + rest.slice(2), rest];
  if (rest.startsWith("nge") && rest.length > 5) return [rest.slice(3), rest.slice(2), "k" + rest.slice(2)]; // mengecat → cat
  if (rest.startsWith("ng")) return VOWEL.test(rest.slice(2)) ? [rest.slice(2), "k" + rest.slice(2)] : [rest.slice(2)];
  if (rest.startsWith("m")) return VOWEL.test(rest.slice(1)) ? ["p" + rest.slice(1), rest] : [rest.slice(1)];
  if (rest.startsWith("n")) return VOWEL.test(rest.slice(1)) ? ["t" + rest.slice(1), rest] : [rest.slice(1)];
  return [rest];
}

// What the word may be without one of its parts, the likeliest first
function peel(word: string): string[] {
  const out: string[] = [];
  const doubled = word.match(/^(.{2,})-(.{2,})$/); // buku-buku, berlari-lari, sayur-mayur
  if (doubled) return [doubled[1], ...peel(doubled[2]), doubled[2]];
  if (/^\D{3,}2$/.test(word)) return [word.slice(0, -1)]; // buku2
  for (const ending of ["nya", "lah", "kah", "pun", "ku", "mu", "kan", "i"]) if (word.endsWith(ending)) out.push(word.slice(0, -ending.length));
  if (/^me[mnlrwy]/.test(word)) out.push(...withoutNasal(word.slice(2)));
  if (/^(di|ku|se|ke)/.test(word)) out.push(word.slice(2));
  if (/^(ter|ber|per|kau)/.test(word)) out.push(word.slice(3));
  if (/^(be|te)/.test(word)) out.push(word.slice(2)); // bekerja
  if (/^pe[mnlrwy]/.test(word)) out.push(...withoutNasal(word.slice(2)));
  if (word.endsWith("an")) out.push(word.slice(0, -2));
  if (/^(n[gy]?|m)[aeiou]/.test(word)) out.push(...withoutNasal(word).filter((w) => w !== word)); // casual speech drops me-: ngobrol, nulis
  return out;
}

// Every shorter word it may come from, those with the least taken off first
export function possibleRoots(word: string): string[] {
  const found = new Set<string>();
  let level = [word.toLowerCase()];
  for (let step = 0; step < 4 && level.length; step++) {
    level = [...new Set(level.flatMap(peel))].filter((w) => w.length > 2 && !found.has(w) && w !== word);
    for (const w of level) found.add(w);
  }
  return [...found];
}

// "active of baca", "alternative spelling of gua": a meaning that only points at another word
export function pointsTo(sense: string): string | null {
  const m = sense.match(/^(?:\([^)]*\) )?([a-z][a-z,\/ -]*) of [“"]?([\p{L}-]+)[”"]?[.;]?$/iu);
  const words = /^(active|passive|basic|imperative|infinitive|informal|colloquial|alternative|nonstandard|superseded|obsolete|archaic|dated|synonym|contraction|clipping|apocopic|syncopic|apheretic|prokem|misspelling|stative|causative|jussive|reflexive|plural|female equivalent|feminine equivalent|nominalization|gerund|equative|superlative)\b/i;
  return m && words.test(m[1]) ? m[2] : null;
}

// Words whose everyday meaning isn't the one listed first
export const USUAL_CLASS: Record<string, string> = {
  bisa: "verb", suka: "verb", ini: "det", gua: "pron", kok: "particle", sedang: "adv", dalam: "prep", sampai: "prep", menurut: "prep", atas: "prep", per: "prep",
  benar: "adj", baku: "adj", pas: "adj", lalu: "adv", rapat: "noun",
};
// Plainer than Wiktionary's "abode" and "progressive aspect", and what people type to find them. Added to the everyday entry.
export const PLAIN_MEANING: Record<string, string> = { rumah: "house; home", sedang: "in the middle of doing something; currently" };
// Listed as a spelling of another word that it isn't
export const NOT_A_FORM = new Set(["sih"]);
