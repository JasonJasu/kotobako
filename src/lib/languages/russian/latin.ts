import { cyrillic, rule, type Rules } from "../cyrillic";

// How Russian is typed in Latin letters: what is before the first space is the likeliest
const VOWEL = "(?<=[aeiouy])", END = "(?![a-z'])";
const LATIN: Rules = [
  rule("tshch", "тщ"), rule("shch", "щ сч", 0.5), rule("sch", "сч щ", 0.2), rule("sh(?=t)", "ш ч"), rule("sh", "ш щ"), rule("ch", "ч"), rule("zh", "ж"), rule("kh", "х"), rule("ts", "ц тс тьс", 0.4),
  rule(`(?:yy|iy|ii)${END}`, "ый ий ии", 0.2), rule("(?<=[^aeiouy ])ya", "я ья ъя", 0.7), rule("(?<=[^aeiouy ])yu", "ю ью ъю ыу", 0.7), rule("(?<=[^aeiouy ])ye", "е ье ъе ые", 0.7), rule("(?<=[^aeiouy ])yo", "ё ьё ъё йо ьо", 0.7), rule("(?<=[^aeiouy ])yi", "ьи ъи ыи", 0.3),
  rule("ya", "я"), rule("yu", "ю"), rule("ye", "е йе", 0.7), rule("yo", "ё йо", 0.7), rule("ia", "ия я ья иа", 0.5), rule("iu", "ию ю ью иу", 0.5), rule("ie", "ие ье е", 0.5), rule("io", "ио ё", 0.5),
  rule(`${VOWEL}y`, "й"), rule(`y${END}`, "ы ый ий", 0.5), rule("y", "ы"), rule(`${VOWEL}i`, "и й", 0.4), rule("i", "и ы"),
  rule("(?<![a-z'])e", "э е", 0.1), rule("e", "е ё э", 0.7), rule("(?<=[scz]h)o", "о ё", 0.3), rule("a", "а"), rule("o", "о"), rule("u", "у"), rule("h", "х г"), rule("(?<=[eo])v(?=o)", "в г", 0.7),
];

export const inCyrillic = (typed: string) => cyrillic(typed, LATIN, "бвдзлмнпрстфжчшщ"); // these can have ь after them
