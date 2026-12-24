import { letters, type Writing } from "../writing";
import { syllableTables } from "./syllables";

export const writing: Writing = {
  menu: "Hangul",
  title: "Hangul, the Korean alphabet",
  intro: "Letters for single sounds, put together in blocks: one block is one syllable. Press one to hear the example.",
  tables: [
    { title: "Vowels", letters: letters(`
ㅏ|a in father|아이=child
ㅓ|between o in hot and u in but|어머니=mother
ㅗ|o in more|오이=cucumber
ㅜ|oo in moon|우유=milk
ㅡ|oo said with spread lips|그림=picture
ㅣ|ee in see|이름=name
ㅐ|e in bed|개=dog
ㅔ|e in bed; today the same as ㅐ|가게=shop`) },
    { title: "With y in front", about: "One more short line adds a y.", letters: letters(`
ㅑ|ya|야구=baseball
ㅕ|yuh|여자=woman
ㅛ|yo|요리=cooking
ㅠ|yu|유리=glass
ㅒ|ye|얘기=story
ㅖ|ye|예=yes`) },
    { title: "Two vowels together", letters: letters(`
ㅘ|wa|과일=fruit
ㅝ|wo|원=won (Korean money)
ㅟ|wee|귀=ear
ㅚ|we|회사=company
ㅙ|we|왜=why
ㅞ|we|웨이터=waiter
ㅢ|ㅡ and ㅣ said as one|의자=chair`) },
    { title: "Consonants", about: "ㄱ ㄷ ㅂ ㅈ are softer between vowels: g d b j.", letters: letters(`
ㄱ|between g and k|가방=bag
ㄴ|n in no|나무=tree
ㄷ|between d and t|다리=leg; bridge
ㄹ|between r and l|라면=instant noodles
ㅁ|m in map|물=water
ㅂ|between b and p|바다=sea
ㅅ|s in sun; sh before ㅣ|사람=person
ㅇ|silent in front of a vowel; ng at the bottom|강=river
ㅈ|between j and ch|집=house
ㅎ|h in hat|하늘=sky`) },
    { title: "With a puff of air", letters: letters(`
ㅋ|k in kin|커피=coffee
ㅌ|t in top|토끼=rabbit
ㅍ|p in pin|포도=grapes
ㅊ|ch in cheese|친구=friend`) },
    { title: "Tight, without any air", letters: letters(`
ㄲ|k in skin, with a tight throat|꽃=flower
ㄸ|t in stop|딸=daughter
ㅃ|p in spin|빵=bread
ㅆ|a sharp s|쌀=uncooked rice
ㅉ|a tight j|짜다=to be salty`) },
    { title: "Building a block", letters: letters(`
가|ㄱ + ㅏ: a tall vowel goes to the right|가다=to go
고|ㄱ + ㅗ: a wide vowel goes below|고기=meat
한|ㅎ + ㅏ + ㄴ: the last consonant goes to the bottom|한국=Korea
값|ㄱ + ㅏ + ㅂ + ㅅ: of two at the bottom, usually one is heard|값=price`) },
    ...syllableTables,
    { title: "Consonants at the bottom", about: "Only seven sounds are left there.", letters: letters(`
ㄱ ㄲ ㅋ|k, cut short|부엌=kitchen
ㄴ|n|산=mountain
ㄷ ㅅ ㅆ ㅈ ㅊ ㅌ ㅎ|t, cut short|꽃=flower
ㄹ|l|말=word; horse
ㅁ|m|밤=night
ㅂ ㅍ|p, cut short|앞=front
ㅇ|ng in sing|방=room`) },
  ],
};
