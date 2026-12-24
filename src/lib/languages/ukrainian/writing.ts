import { letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Cyrillic",
  title: "The Ukrainian alphabet",
  intro: "33 letters and an apostrophe, the ones you nearly know first. Press one to hear the example. The mark on a vowel shows the stress; it isn't written in ordinary texts.",
  tables: [
    { title: "They look and sound familiar", letters: letters(`
А а|a in father|авто́бус=bus
Е е|e in met|екра́н=screen
І і|ee in see|і́нший=other
К к|k in skin|кіт=cat
М м|m in map|мо́ва=language
О о|o in more|о́ко=eye
Т т|t in stop|там=there`) },
    { title: "They look familiar but sound different", letters: letters(`
В в|v in very; w in now after a vowel|вода́=water
И и|i in bit|син=son
Н н|n in no|ніч=night
Р р|a rolled r|рука́=hand
С с|s in sun|сон=sleep
У у|oo in moon|учи́тель=teacher
Х х|ch in Scottish loch|хліб=bread`) },
    { title: "New letters", letters: letters(`
Б б|b in bed|брат=brother
Г г|h in behind, not g|голова́=head
Ґ ґ|g in go; a rare letter|ґу́дзик=button
Д д|d in day|день=day
Є є|ye in yes|є=there is
Ж ж|s in pleasure|жі́нка=woman
З з|z in zoo|зима́=winter
Ї ї|yee in yeast|ї́жа=food
Й й|y in boy|мій=my
Л л|l in full|лі́то=summer
П п|p in spin|пес=dog
Ф ф|f in film|фільм=film
Ц ц|ts in cats|цу́кор=sugar
Ч ч|ch in cheese|час=time
Ш ш|sh in shop|шко́ла=school
Щ щ|sh and ch in one, as in fresh cheese|що=what
Ю ю|yu in Yukon|ю́ність=youth
Я я|ya in yard|я́блуко=apple`) },
    { title: "Signs without a sound", letters: letters(`
Ь ь|soft sign: the consonant before it is said with the tongue raised, as if y followed|сіль=salt
’|apostrophe: a short break, and the next vowel starts with y|сім’я́=family`) },
    { title: "Letters together, and sounds that change", about: "Most words sound just as they are written. These are the exceptions.", letters: letters(`
дж|j in jam|бджола́=bee
дз|ds in beds, as one sound|дзвін=bell
зг|z and h, two sounds|зго́да=agreement
е, и|without stress they sound nearly the same|весна́=spring
-в|at the end of a word like w in now|лев=lion
-ться|a long, soft ts, then a|сміє́ться=he laughs; she laughs`) },
  ],
};
