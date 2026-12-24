import { letters, type Writing } from "../writing";
import { pinyinTables } from "./pinyin";

export const writing: Writing = {
  menu: "Characters",
  title: "Pinyin, the sounds of Chinese",
  intro: "Pinyin writes the sound of a character in Latin letters, but many of them don't sound as in English. Press one to hear the example.",
  tables: [
    { title: "Tones", about: "The same syllable means something else in each tone.", letters: letters(`
mā|1st tone: high and flat|妈=mum
má|2nd tone: rising, as in “What?”|麻=hemp; numb
mǎ|3rd tone: low, then a little up|马=horse
mà|4th tone: falling, as in “No!”|骂=to scold
ma|no tone: short and light|吗=(makes a question)`) },
    { title: "In pairs: without and with a puff of air", letters: letters(`
b|p in spin|八=bā, eight
p|p in pin|朋友=péng yǒu, friend
d|t in stop|大=dà, big
t|t in top|他=tā, he
g|k in skin|高=gāo, tall
k|k in kin|看=kàn, to look
j|j in jeep, the tongue behind the lower teeth|家=jiā, home
q|ch in cheese, in the same place|去=qù, to go
zh|j in jump, the tongue curled back|中=zhōng, middle
ch|ch in chop, the tongue curled back|吃=chī, to eat
z|ds in beds|早=zǎo, early
c|ts in cats|菜=cài, dish; vegetable`) },
    { title: "Other consonants", letters: letters(`
x|between s and sh, with a smile|小=xiǎo, small
sh|sh in shop, the tongue curled back|书=shū, book
r|between r and the s in pleasure|人=rén, person
h|between h and the ch in Scottish loch|好=hǎo, good`) },
    { title: "Vowels that surprise", letters: letters(`
e|uh, far back in the mouth|喝=hē, to drink
ü|ee with rounded lips; written u after j, q, x and y|女=nǚ, woman
i|after z, c, s, zh, ch, sh, r: not ee, the consonant just goes on|四=sì, four
ian|yen|天=tiān, day; sky
ei|ay in day|黑=hēi, black
ui|way|水=shuǐ, water
iu|yo in yo-yo|六=liù, six
ao|ow in cow|猫=māo, cat
ou|o in go|狗=gǒu, dog
un|wun, very short|春=chūn, spring
ong|oong|东=dōng, east`) },
    ...pinyinTables(),
  ],
};
