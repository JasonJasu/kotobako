import { alphabet, letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Cyrillic",
  title: "The Cyrillic alphabet",
  intro: "33 letters, the ones you nearly know first. Press one to hear the example. The alphabet in order is at the end. The mark on a vowel shows the stress; it isn't written in ordinary texts.",
  tables: [
    { title: "They look and sound familiar", letters: letters(`
А а|a in father|а́дрес=address
К к|k in skin|кот=cat
М м|m in map|ма́ма=mum
О о|o in more|дом=house
Т т|t in stop|там=there`) },
    { title: "They look familiar but sound different", letters: letters(`
В в|v in very|вода́=water
Е е|ye in yes|е́сли=if
Н н|n in no|нос=nose
Р р|a rolled r|ры́ба=fish
С с|s in sun|сок=juice
У у|oo in moon|у́тро=morning
Х х|ch in Scottish loch|хлеб=bread`) },
    { title: "New letters", letters: letters(`
Б б|b in bed|брат=brother
Г г|g in go|го́род=city
Д д|d in day|день=day
Ё ё|yo in yonder, always stressed; often written е|ёлка=fir tree
Ж ж|s in pleasure, but darker|жена́=wife
З з|z in zoo|зима́=winter
И и|ee in see|и́мя=name
Й й|y in boy|май=May
Л л|l in full|ла́мпа=lamp
П п|p in spin|па́па=dad
Ф ф|f in film|фильм=film
Ц ц|ts in cats|цвет=colour
Ч ч|ch in cheese|чай=tea
Ш ш|sh in shop, but darker|шко́ла=school
Щ щ|a long, soft sh|щека́=cheek
Ы ы|between i in bit and oo in book|ты=you
Э э|e in met|э́то=this
Ю ю|yu in Yukon|юг=south
Я я|ya in yard|я́блоко=apple`) },
    { title: "Signs without a sound", letters: letters(`
Ь ь|soft sign: the consonant before it is said with the tongue raised, as if y followed|соль=salt
Ъ ъ|hard sign: a short break before the vowel|объём=volume`) },
    { title: "Sounds that change", about: "What you hear isn't always what is written.", letters: letters(`
о|without stress it sounds like a: vada|вода́=water
е, я|without stress they sound like a short i|язы́к=language
-б -в -г -д -з|at the end of a word like p, f, k, t, s: got|год=year
-ого -его|the г sounds like v: yivo|его́=him; his
что|the ч sounds like sh: shto|что=what`) },
    alphabet(`А|а|a; Б|бэ|be; В|вэ|ve; Г|гэ|ge; Д|дэ|de; Е|е|ye; Ё|ё|yo; Ж|жэ|zhe; З|зэ|ze; И|и|ee; Й|и краткое|short i; К|ка|ka; Л|эль|el; М|эм|em; Н|эн|en; О|о|o; П|пэ|pe; Р|эр|er; С|эс|es; Т|тэ|te; У|у|oo; Ф|эф|ef; Х|ха|kha; Ц|цэ|tse; Ч|че|che; Ш|ша|sha; Щ|ща|shcha; Ъ|твёрдый знак|hard sign; Ы|ы|y; Ь|мягкий знак|soft sign; Э|э|e; Ю|ю|yu; Я|я|ya`),
  ],
};
