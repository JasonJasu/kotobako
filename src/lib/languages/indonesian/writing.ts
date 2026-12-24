import { alphabet, letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Alphabet",
  title: "Indonesian letters and sounds",
  intro: "Indonesian is said almost exactly as it's written. Press one to hear the example.",
  tables: [
    alphabet(`A|a|ah; B|be|bay; C|ce|chay; D|de|day; E|e|ay; F|ef|eff; G|ge|gay; H|ha|hah; I|i|ee; J|je|jay; K|ka|kah; L|el|ell; M|em|emm; N|en|enn; O|o|oh; P|pe|pay; Q|ki|kee; R|er|air, with a rolled r; S|es|ess; T|te|tay; U|u|oo; V|ve|fay; W|we|way; X|eks|eks; Y|ye|yay; Z|zet|zet`),
    { title: "Vowels", letters: letters(`
a|a in father|apa=what
i|ee in see|ini=this
u|oo in moon|buku=book
o|o in more|orang=person
e|mostly the a in about|empat=four
e|in some words e in bed; the spelling doesn't show it|enak=tasty`) },
    { title: "Consonants that sound different", letters: letters(`
C c|ch in cheese, always|cinta=love
G g|g in go, always|gigi=tooth
J j|j in jam|jalan=street
R r|rolled|rumah=house
Y y|y in yes|saya=I
V v|f in film|visa=visa
-h|heard at the end of a word too|sudah=already
-k|at the end of a word cut short in the throat|tidak=no; not`) },
    { title: "Letters together", letters: letters(`
ng|ng in singer, also at the start of a word|dengan=with
ngg|ng in finger|tinggi=high
ny|ny in canyon|nyamuk=mosquito
sy|sh in shop|syarat=condition
kh|ch in Scottish loch|khusus=special
ai|i in mine; often e in everyday speech|pantai=beach
au|ow in cow; often o in everyday speech|pulau=island
oi|oy in boy|koboi=cowboy`) },
  ],
};
