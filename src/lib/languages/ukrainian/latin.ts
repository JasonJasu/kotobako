import { cyrillic, rule, type Rules } from "../cyrillic";

// How Ukrainian is typed in Latin letters: what is before the first space is the likeliest
const VOWEL = "(?<=[aeiouy])", END = "(?![a-z'])", LIP = "(?<=[bpvmfrk])"; // after these, an apostrophe comes before я ю є ї: сім'я
const LATIN: Rules = [
  rule("zgh", "зг"), rule("shch", "щ"), rule("sch", "щ сч", 0.3), rule("sh", "ш щ"), rule("ch", "ч"), rule("zh", "ж зг"), rule("kh", "х"), rule("ts", "ц тс тьс", 0.4),
  rule(`(?:yy|iy|yi)${END}`, "ий ій ії ї", 0.4), rule(`ii${END}`, "ій ії ий", 0.3), rule(`${LIP}ia`, "іа 'я я ія", 0.2), rule(`${LIP}ya`, "'я я ія", 0.2), rule(`${LIP}iu`, "іу 'ю ю ію", 0.2), rule(`${LIP}yu`, "'ю ю ію", 0.2), rule(`${LIP}[yi]e`, "'є є іє", 0.2),
  rule("(?<=[^aeiouy ])ya", "я 'я ья", 0.7), rule("(?<=[^aeiouy ])yu", "ю 'ю ью", 0.7), rule("(?<=[^aeiouy ])ye", "є 'є ьє", 0.7), rule("ya", "я"), rule("yu", "ю"), rule("ye", "є"), rule("yo", "йо ьо ьйо", 0.1), rule("y(?=i[aeu])", "и і"), rule("yi", "ї 'ї ий", 0.3), rule("(?<=[^aeiouy ])ia", "іа ія я 'я ья", 0.1), rule("ia", "я ія іа 'я ья", 0.3), rule("iu", "ю ію іу", 0.2), rule("ie", "є іє", 0.2), rule("io", "йо ьо іо", 0.2),
  rule(`${VOWEL}y`, "й"), rule(`y${END}`, "и ий і", 0.5), rule("(?<![a-z'])y", "й и", 0.3), rule("y", "и і"), rule(`${VOWEL}i`, "ї й і", 0.2), rule("i", "і и ї 'ї", 0.5),
  rule("e", "е є", 0.6), rule("a", "а"), rule("(?<=[dzlnst])o", "о ьо", 0.6), rule("o", "о"), rule("u", "у"), rule("h", "г х", 0.4), rule("g", "г ґ", 0.4),
];

export const inCyrillic = (typed: string) => cyrillic(typed, LATIN, "дзлнстцр"); // these can have ь after them
