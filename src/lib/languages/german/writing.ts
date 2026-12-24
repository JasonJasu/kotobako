import { letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Alphabet",
  title: "German letters and sounds",
  intro: "The letters you may not know, and those that sound different from English. Press one to hear the example.",
  tables: [
    { title: "Extra letters", about: "Without them on the keyboard, write ae, oe, ue and ss.", letters: letters(`
Ä ä|e in bed; when long, like air|Käse=cheese
Ö ö|say e with rounded lips|schön=beautiful
Ü ü|say ee with rounded lips|über=over; about
ß|s in sun, after a long vowel|Straße=street`) },
    { title: "Consonants that sound different", letters: letters(`
W w|v in very|Wasser=water
V v|mostly f in father|Vater=father
Z z|ts in cats|Zeit=time
J j|y in yes|ja=yes
S s|z in zoo before a vowel, otherwise s in sun|Sonne=sun
R r|in the throat; at the end of a word almost a|rot=red
-b -d -g|at the end of a word like p, t, k|Hund=dog
-ig|at the end of a word like ich|wichtig=important
h|silent after a vowel, which it makes long|gehen=to go`) },
    { title: "Letters together", letters: letters(`
ch|after a, o, u: ch in Scottish loch|Buch=book
ch|after other letters: the h in huge, but longer|ich=I
sch|sh in shop|Schule=school
sp-|shp, at the start|spielen=to play
st-|sht, at the start|Stadt=city
qu|kv|Quelle=source
pf|p and f as one|Apfel=apple
tsch|ch in cheese|Deutsch=German
chs|x in fox|sechs=six
ng|ng in singer, without a g after it|jung=young`) },
    { title: "Vowels together", letters: letters(`
ei, ai|i in mine|mein=my
ie|ee in see|viel=much
eu, äu|oy in boy|heute=today
au|ow in cow|Haus=house`) },
  ],
};
