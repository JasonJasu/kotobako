// Korean: endings that say what a noun does in the sentence are written on to it, as in 학교에서.
import { getDictDB } from "#lib/server/dict-db.ts";
import { baseWords, explain, findEntries, isForm, keep, type BaseRow, type Entry, type WordPart } from "#lib/server/entries.ts";
import { levels, sentences, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import type { LanguageRules } from "../server";
import { everydayRank, isPlace, oldLast, relatedForms, usualFirst } from "../shared";
import type { Option } from "../spellings";
import { wordsSpelled } from "../typed";
import { GRAMMAR } from "./grammar";
import { hangul } from "./latin";
import { USUAL_MEANING } from "./usual";

const LANG = "Korean";

// What can follow a noun. Some depend on whether it ends in a consonant: 집이, 학교가.
const AFTER_CONSONANT = "은 이 을 과 으로 이랑 이나 이고 이며 이라 이라고 이라는 이라도 이라면 이야 이에요 이었다 이었어요 이지만 이면 이든 아".split(" ");
const AFTER_VOWEL = "는 가 를 와 로 랑 나 고 며 라 라고 라는 라도 라면 야 예요 였다 였어요 지만 면 든 다".split(" ");
const AFTER_ANY = `들 의 에 에서 에게 에게서 한테 한테서 께 께서 도 만 까지 부터 처럼 보다 마다 조차 마저 밖에 만큼 대로 뿐 하고 이다 이었던 입니다 입니까 인 일 이신 에서부터 로부터 으로부터 로서 으로서 로써 으로써 씩 째 쯤 서 인데 인지 인가 일까 이네요 이니까 이라서 에다 에다가`.split(" ");
// Also endings of verbs, so 먹는 is from 먹다 and not the noun 먹
const ALSO_VERBAL = new Set("은 는 을 나 고 며 면 지만 든 인 일 야 라 라고 라는 라도 라면 도 만 아 가 다 인데 인지 인가 일까".split(" "));
// Nouns that are still meant before those: 나는, 물을
const NOUN_FIRST = new Set("나 저 너 우리 그 이 때 물 개 배 비 차 새 키 해 눈 길 일 말 손 책 밥 집 것 거 수".split(" "));

const final = (word: string) => (word.charCodeAt(word.length - 1) - 0xAC00) % 28; // the last consonant: 0 for none, 8 for ㄹ

// The word without one of its endings, the longest ending first
function peel(word: string): [rest: string, ending: string][] {
  const fits = (list: string[], ok: (rest: string, ending: string) => boolean) =>
    list.filter((e) => word.length > e.length && word.endsWith(e)).map((e): [string, string] => [word.slice(0, -e.length), e]).filter(([rest, e]) => ok(rest, e));
  return [
    ...fits(AFTER_CONSONANT, (rest, e) => final(rest) > 0 && !(e === "으로" && final(rest) === 8)),
    ...fits(AFTER_VOWEL, (rest, e) => final(rest) === 0 || (e === "로" && final(rest) === 8)),
    ...fits(AFTER_ANY, () => true),
  ].sort((a, b) => b[1].length - a[1].length);
}

// Pronouns that change or are shortened
const CONTRACTED: Record<string, string> = {
  내가: "나", 난: "나", 제가: "저", 네가: "너", 니가: "너", 니: "너", 넌: "너", 널: "너", 누가: "누구", 누굴: "누구", 뭘: "뭐", 거: "것", 건: "것", 걸: "것", 게: "것",
  그건: "그거", 그걸: "그거", 이건: "이거", 이걸: "이거", 저건: "저거", 저걸: "저거",
};

// Forms that belong to a noun, though a verb has the same: 약을 is medicine, not shrewd
const NOUN_FORMS = new Set("약은 약을 달은 달을 숨을 불을 밭은 밭을 뒤는 소는 삶은 삶을 입을 감을 속은 속을 담을".split(" "));

// 사람들에게는 → 사람. `sure` when no verb ends like this.
async function nounOf(word: string): Promise<{ noun: string; sure: boolean } | null> {
  const isNoun = (entries?: Entry[]) => entries?.some((e) => ["noun", "other"].includes(e.word_class));
  const all: [word: string, last: string][] = [];
  const sure = ([w, last]: [string, string]) => !ALSO_VERBAL.has(last) || NOUN_FIRST.has(w);
  for (let level: typeof all = [[word, ""]]; level.length && all.length < 100;) {
    level = level.flatMap(([w, last]) => peel(w).map(([rest, ending]): [string, string] => [rest, last || ending]));
    const known = await findEntries(level.flatMap(([w]) => [w, CONTRACTED[w] ?? w]), LANG);
    for (const part of level) {
      const noun = CONTRACTED[part[0]] ?? part[0];
      if (isNoun(known.get(noun))) return { noun, sure: sure(part) };
    }
    all.push(...level);
  }
  // 얘기를 → 얘기, which is short for 이야기
  for (const part of all) {
    const [noun] = await baseWords(part[0], LANG);
    if (noun && isNoun((await findEntries([noun], LANG)).get(noun))) return { noun, sure: sure(part) };
  }
  return null;
}

// Endings of verbs that the dictionary's tables leave out
const longest = (list: string) => list.trim().split(/\s+/).sort((a, b) => b.length - a.length);
const VERB_ENDINGS = longest(`다 지 지요 죠 고 고요 는지 은지 니 냐 나요 네 네요 는데 은데 는데요 은데요 던 던데 던데요 지만 다고 다는 다면 다가 라고 도록 게 자 자마자 려고 려면 러 면서 며 소 거든 거든요 더라 더니 든지 구나 군요
  까요 까 어 어요 어서 으면 으면서 으며 으니 으니까 으나 으러 으려고 으려면 으세요 을까 을까요 을게요 을래 을래요 을수록 을지 읍시다 습니다 습니까 습니다만 는가 은가 잖아 잖아요 을`);
// Nouns end like this too: 먹기는, but 연기는
const LOOSE = longest("나 기 기도 기를 기는 기만 기에 기에는 기로 기가 기까지 기보다");
// These follow a form with ㄹ: 갈까요, 배울수록
const AFTER_L = longest("수록 까요 까 게요 게 래요 래 지도");
// And these a form with 아 or 어: 앉아도, 말해줘, 깨끗해졌어요
const AFTER_A = longest(`도 야 서 주세요 줘 줘요 줬어 줬어요 주시겠어요 줄게요 줄래요 주다 준다 주는 준 줄 주었다 봐 봐요 봤어요 보세요 본 버렸다 버렸어요 버린
  지다 져요 졌어요 졌다 지고 지면 지는 져서 졌습니다 집니다 질 진`);
const isA = (word: string) => final(word) === 0 && [0, 1, 4, 6, 9, 10, 14].includes(Math.floor((word.charCodeAt(word.length - 1) - 0xAC00) / 28) % 21); // ends in ㅏ ㅐ ㅓ ㅕ ㅘ ㅙ ㅝ

// The last syllable with another final consonant, and another vowel
function change(word: string, end: number, vowels: Record<number, number> = {}): string {
  const code = word.charCodeAt(word.length - 1) - 0xAC00, vowel = Math.floor(code / 28) % 21;
  return word.slice(0, -1) + String.fromCharCode(0xAC00 + Math.floor(code / 588) * 588 + (vowels[vowel] ?? vowel) * 28 + end);
}
const PAST = { 9: 8, 14: 13, 6: 20, 10: 11, 1: 0 }; // 봤 → 보, 줬 → 주, 렸 → 리, 됐 → 되, 했 → 하


// 있었던 → 있다, 보았다 → 보다, 드릴까요 → 드리다
// `noun` is what the word would be otherwise
async function verbOf(typed: string, noun?: string): Promise<string | null> {
  const word = typed.replace("하였", "했");
  const without = (list: string[], ok: (rest: string, ending: string) => boolean) =>
    list.filter((e) => word.length > e.length && word.endsWith(e) && ok(word.slice(0, -e.length), e)).map((e) => word.slice(0, -e.length));
  const formOf = async (rest: string) => (await baseWords(rest, LANG, usualVerb)).find((w) => w.endsWith("다"));
  for (const r of without(AFTER_L, (rest) => final(rest) === 8)) {
    const verb = await formOf(r);
    if (verb) return verb;
  }
  // 갑시다 → 갑니다
  const polite = /.시다$/.test(word) && final(word.slice(0, -2)) === 17 ? await formOf(`${word.slice(0, -2)}니다`) : null;
  if (polite) return polite;
  // 을 only after a past: 어렸을. ㄷ becomes ㄹ before a vowel: 들으면서 → 듣다
  const rests = without(VERB_ENDINGS, (rest, e) => e !== "을" || final(rest) === 20).map((r) => (/^[으을읍]/.test(word.slice(r.length)) && final(r) === 8 ? change(r, 7) : r));
  const whole = [...new Set(rests.flatMap((r) => [`${r}다`, `${r.replace(/[았었였]$/, "")}다`, ...(final(r) === 20 ? [`${change(r, 0, PAST)}다`] : [])]))].filter((w) => w !== "다");
  const known = await findEntries(whole, LANG);
  for (const w of whole) {
    if (known.get(w)?.some((e) => ["verb", "adjective"].includes(e.word_class))) return w;
    const [verb] = await baseWords(w, LANG, usualVerb);
    if (verb) return verb;
  }
  for (const r of rests) {
    const [verb] = await baseWords(r, LANG, usualVerb);
    if (verb?.endsWith("다")) return verb;
  }
  // From here on it may well be a noun: 노래도, 연기가
  const fits = (rest: string, verb: string, helps = false) =>
    !noun || (rest.length > 1 && /[아어여워와]$/.test(rest)) || ((noun.length === 1 || helps) && USUAL_VERBS.includes(verb));
  for (const r of without(LOOSE, () => true)) {
    const verb = `${r}다`;
    if ((await findEntries([verb], LANG)).get(verb)?.some((e) => e.word_class === "verb") && fits(r, verb)) return verb;
  }
  for (const e of AFTER_A.filter((a) => word.length > a.length && word.endsWith(a))) {
    const rest = word.slice(0, -e.length), verb = isA(rest) ? await formOf(rest) : null;
    if (verb && fits(rest, verb, /^[주준줄줘줬]/.test(e))) return verb;
  }
  return null;
}

// Verbs that share forms with others, the likeliest to be meant first: 간다 is from 가다, not 갈다
const USUAL_VERBS = "하다 가다 있다 없다 오다 보다 되다 주다 알다 살다 먹다 듣다 마시다 자다 사다 쓰다 드시다 읽다 걷다 묻다 타다 나다 크다 좋다 많다 같다 말다".split(" ");
function usualVerb(rows: BaseRow[]): BaseRow | undefined {
  const lemma = USUAL_VERBS.find((v) => rows.some((r) => r.lemma === v));
  return rows.find((r) => r.lemma === lemma);
}

// Listed on their own too, but better known as forms: 좋아요 isn't only a "like"
const AS_FORM = new Set("좋아요 위해 하고 보고 하면 하지 할 갈 볼 올 온 탈 해 해라 와서 가 가는 가자 가요 대한 지난 미친 거야 일이 나의 저의".split(" "));
// The entry to show, where Wiktionary starts with another
const USUAL: Record<string, string> = { 안: "adv", 못: "adv", 저: "pron", 네: "intj", 다: "adv", 년: "counter" };
// Everyday meanings that Wiktionary puts further down, by word and part of speech
const PLAIN: Record<string, string> = {
  "있다 adj": "to be; to exist; to have", "우리 pron": "we; us; our", "년 counter": "year", "내 det": "my", "제 det": "my (polite)", "그 det": "that; the; he (그는, 그가)", "좀 adv": "a little; please", "뭐 pron": "what; something", "중 noun": "in the middle of; during; among",
  "이다 particle": "to be (after a noun)", "하다 verb": "to do", "때문에 adv": "because of; due to", "저 pron": "I; me (polite)", "다 adv": "all; everything",
};

// "topic-marked form of 나 (na)", "contraction of 조금 (jogeum): a little": only another form of a word
const onlyAnother = (gloss: string): string | null =>
  gloss.match(/^[\p{L} ,“”"()-]*?\b(?:form|spelling|allomorph|adnominal|determinative|determiner|infinitive|participle|contraction) of ([\uAC00-\uD7AF]+)(?=$|[ ,:;.(])/u)?.[1] ?? null;

async function baseForm(word: string): Promise<string | null> {
  const own = await isForm(word, LANG);
  if (CONTRACTED[word]) return CONTRACTED[word];
  if (NOUN_FORMS.has(word)) return word.slice(0, -1);
  if (own && !AS_FORM.has(word)) return word;
  const found = await nounOf(word);
  if (found?.sure) return found.noun;
  const [verb] = await baseWords(word, LANG, usualVerb);
  return verb ?? (await verbOf(word, found?.noun)) ?? found?.noun ?? (own ? word : null);
}

// Verbs that nouns are made into, and what else a noun can end with: 공연하다, 기록되다, 간접적
const LIGHT = new Set("하다 되다 시키다 받다 당하다".split(" "));
// The dictionary has these under other meanings: 적 as an enemy
const SUFFIXES: Record<string, string> = {
  적: "-ic, -al: having to do with it", 자: "person", 객: "guest; visitor", 장: "place", 실: "room", 비: "cost; expenses", 품: "goods; article", 생: "student",
  권: "right", 률: "rate", 율: "rate", 력: "power; ability", 성: "-ity, -ness", 용: "for the use of", 별: "by; according to", 님: "(respectful, after a title)",
};

// The words inside one the dictionary doesn't have: 공연했어요 → 공연, 하다. 공항버스 → 공항, 버스
async function wordParts(word: string): Promise<WordPart[]> {
  if (!/^[가-힣]{3,12}$/.test(word)) return [];
  const pieces = Array.from({ length: word.length - 2 }, (_, i) => [word.slice(0, i + 2), word.slice(i + 2)]).reverse(); // the longest first word first
  const known = await findEntries([...pieces.flat(), ...LIGHT], LANG);
  const isNoun = (w: string) => known.get(w)?.some((e) => e.word_class === "noun");
  const part = (w: string): WordPart => {
    if (SUFFIXES[w]) return { word: `-${w}`, translation: SUFFIXES[w] };
    const [entry] = known.get(w)!;
    return { word: w, entry_id: Number(entry.id), reading: entry.reading, translation: JSON.parse(entry.senses)[0], common: false };
  };
  for (const [noun, rest] of pieces.filter(([noun]) => isNoun(noun))) {
    const verb = /^[하해했한할함합되돼됐된될됨됩시받당]/.test(rest) ? await baseForm(rest) : null;
    if (verb && LIGHT.has(verb)) return [part(noun), part(verb)];
  }
  const two = pieces.find(([a, b]) => isNoun(a) && (b.length > 1 ? isNoun(b) : !!SUFFIXES[b]));
  return two ? two.map(part) : [];
}

// place among the most used, word with a number to tell it from others, part of speech, hanja, level: 2986	가구03	명	家口	C
const CITIES = new Set("경주 고려 대구 대전 부산 전주 조선".split(" ")); // and kingdoms, whose names are ordinary words in the dictionary
const levelList: Parser = (line, w) => {
  const [place, listed = "", kind, , level] = line.split("\t"), word = listed.replace(/\d+$/, "");
  if (level && !(kind === "고" && CITIES.has(word))) w.grade(word, "ABC".indexOf(level.trim()) + 1, Number(place) || 1e6); // names have no place
};

// The words by how the dictionary writes them in Latin letters: 밝히다 is balkida, which the rules for letters don't lead back to
const byReading = () => keep("latin", LANG, async () => {
  const words = new Map<string, string[]>();
  for (const r of (await (await getDictDB()).execute({ sql: "SELECT DISTINCT form, reading FROM forms WHERE language=? AND reading IS NOT NULL", args: [LANG] })).rows) {
    const key = String(r.reading).toLowerCase().replace(/[^a-z]/g, "");
    words.set(key, [...(words.get(key) ?? []), String(r.form)]);
  }
  return words;
});

export const korean: LanguageRules = {
  samples: "먹다 물 친구 크다 책 자다 개 아름답다 학교 읽다 나무 새롭다",
  packs: [wiktionary(LANG, 22), levels(LANG, "Word levels", "한국어 학습용 어휘 목록 © National Institute of Korean Language, KOGL Type 1",
    [{ url: "https://www.korean.go.kr/common/download.do?file_path=etcData&c_file_name=b73a8438-4713-4436-8481-ec26fd0dce2a_0.txt&o_file_name=words.txt", encoding: "euc-kr" }]), sentences(LANG, 1, "en-ko")],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  baseForm,
  arrange: (form, entries) => usualFirst(USUAL_MEANING, form, entries) ?? oldLast(entries),
  parts: wordParts,
  searchTyped: async (typed, guess) => {
    const read = ((await byReading()).get(typed.toLowerCase().replaceAll(" ", "")) ?? []).map((word): Option => [word, 0]);
    return wordsSpelled([...read, ...hangul(typed).filter(([word]) => !read.some(([r]) => r === word))], LANG, baseForm, guess);
  },
  related: (word, base) => relatedForms(word, base, LANG),
  explain: (senses) => explain(senses, LANG),
  grammar: GRAMMAR,
  shortWords: true, // most are
  attachedEndings: true,
  wiktionary: {
    keepsName: (e) => isPlace(e) || ["중국", "하나님"].includes(e.word),
    formsOfForms: true,
    onlyAnother,
    plainMeaning: (word, pos) => PLAIN[`${word} ${pos}`],
    rank: everydayRank(USUAL, PLAIN),
  },
};
