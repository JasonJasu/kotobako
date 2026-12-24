// Korean: endings that say what a noun does in the sentence are written on to it, as in 학교에서.
import { baseWords, explain, findEntries, isForm, type BaseRow, type Entry } from "#lib/server/entries.ts";
import { levels, wiktionary } from "#lib/server/packs.ts";
import type { Parser } from "#lib/server/pack-writer.ts";
import type { LanguageRules } from "../server";
import { everydayRank, isPlace, relatedForms } from "../shared";
import { GRAMMAR } from "./grammar";

const LANG = "Korean";

// What can follow a noun. Some depend on whether it ends in a consonant: 집이, 학교가.
const AFTER_CONSONANT = "은 이 을 과 으로 이랑 이나 이고 이며 이라 이라고 이라는 이라도 이라면 이야 이에요 이었다 이었어요 이지만 이면 이든 아".split(" ");
const AFTER_VOWEL = "는 가 를 와 로 랑 나 고 며 라 라고 라는 라도 라면 야 예요 였다 였어요 지만 면 든".split(" ");
const AFTER_ANY = `들 의 에 에서 에게 에게서 한테 한테서 께 께서 도 만 까지 부터 처럼 보다 마다 조차 마저 밖에 만큼 대로 뿐 하고 이다 이었던 입니다 입니까 인 일 이신 에서부터 로부터 으로부터 로서 으로서 로써 으로써 씩 째 쯤 서`.split(" ");
// Also endings of verbs, so 먹는 is from 먹다 and not the noun 먹
const ALSO_VERBAL = new Set("은 는 을 나 고 며 면 지만 든 인 일 야 라 라고 라는 라도 라면 도 만 아 가".split(" "));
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
const VERB_ENDINGS = `다 지 지요 죠 고 고요 는지 은지 니 냐 나요 네 네요 는데 은데 던 지만 다고 다는 다면 라고 도록 게 자 려고 러 면서 며 기 소 거든 더라 더니 든지 구나 군요
  까요 까 어 어요 어서 으면 습니다 습니까 습니다만`.split(/\s+/).sort((a, b) => b.length - a.length);

// 있었던 → 있다, 보았다 → 보다, 드릴까요 → 드리다
async function verbOf(word: string): Promise<string | null> {
  const rests = VERB_ENDINGS.filter((e) => word.length > e.length && word.endsWith(e)).map((e) => word.slice(0, -e.length));
  const whole = [...new Set(rests.flatMap((r) => [`${r}다`, `${r.replace(/[았었였]$/, "")}다`]))].filter((w) => w !== "다");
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
  return null;
}

// Verbs that share forms with others, the likeliest to be meant first: 간다 is from 가다, not 갈다
const USUAL_VERBS = "하다 가다 있다 없다 오다 보다 되다 주다 알다 살다 먹다 듣다 마시다 자다 사다 쓰다 읽다 걷다 묻다 타다 나다 크다 좋다 많다 같다 말다".split(" ");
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
  if (own && !AS_FORM.has(word)) return word;
  const found = await nounOf(word);
  if (found?.sure) return found.noun;
  const [verb] = await baseWords(word, LANG, usualVerb);
  return verb ?? (await verbOf(word)) ?? found?.noun ?? (own ? word : null);
}

// place among the most used, word with a number to tell it from others, part of speech, hanja, level: 2986	가구03	명	家口	C
const CITIES = new Set("경주 고려 대구 대전 부산 전주 조선".split(" ")); // and kingdoms, whose names are ordinary words in the dictionary
const levelList: Parser = (line, w) => {
  const [place, listed = "", kind, , level] = line.split("\t"), word = listed.replace(/\d+$/, "");
  if (level && !(kind === "고" && CITIES.has(word))) w.grade(word, "ABC".indexOf(level.trim()) + 1, Number(place) || 1e6); // names have no place
};

export const korean: LanguageRules = {
  packs: [wiktionary(LANG, 22), levels(LANG, "Word levels", "한국어 학습용 어휘 목록 © National Institute of Korean Language, KOGL Type 1",
    [{ url: "https://www.korean.go.kr/common/download.do?file_path=etcData&c_file_name=b73a8438-4713-4436-8481-ec26fd0dce2a_0.txt&o_file_name=words.txt", encoding: "euc-kr" }])],
  parsers: { levels: levelList },
  textFiles: ["levels"],
  baseForm,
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
