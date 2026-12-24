import { alphabet, letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Alphabet",
  title: "Spanish letters and sounds",
  intro: "Spanish is said almost exactly as it's written. Press one to hear the example.",
  tables: [
    alphabet(`A|a|ah; B|be|beh; C|ce|seh, in Spain theh; D|de|deh; E|e|eh; F|efe|EH-feh; G|ge|heh; H|hache|AH-cheh; I|i|ee; J|jota|HOH-tah; K|ka|kah; L|ele|EH-leh; M|eme|EH-meh; N|ene|EH-neh; Ñ|eñe|EH-nyeh; O|o|oh; P|pe|peh; Q|cu|koo; R|erre|EH-rreh; S|ese|EH-seh; T|te|teh; U|u|oo; V|uve|OO-beh; W|uve doble|OO-beh DOH-bleh; X|equis|EH-kees; Y|ye|yeh; Z|zeta|SEH-tah, in Spain THEH-tah`),
    { title: "Extra letters and signs", letters: letters(`
Ñ ñ|ny in canyon|niño=child
Á É Í Ó Ú|the stress is here; the sound stays the same|café=coffee
Ü ü|in güe and güi, the u is heard|pingüino=penguin
¿ ?|around a question|¿Qué tal?=How are you?
¡ !|around an exclamation|¡Hola!=Hello!`) },
    { title: "Vowels", about: "Always the same five sounds, short and clear.", letters: letters(`
a|a in father|casa=house
e|e in bed|mesa=table
i|ee in see|vino=wine
o|o in more|solo=alone
u|oo in moon|uno=one`) },
    { title: "Consonants that sound different", letters: letters(`
H h|silent|hora=hour
J j|ch in Scottish loch|jamón=ham
G g|before e and i like j, otherwise g in go|gente=people
C c|before e and i like z, otherwise k|cinco=five
Z z|th in think in most of Spain, s in Latin America|zapato=shoe
V v|the same as b|vivir=to live
D d|between vowels th in this|nada=nothing
R r|one tap of the tongue, as in American butter|pero=but
RR rr|rolled; a single r at the start of a word too|perro=dog
Y y|y in yes; on its own ee|yo=I`) },
    { title: "Letters together", letters: letters(`
LL ll|y in yes|llamar=to call
CH ch|ch in cheese|leche=milk
QU qu|k; the u is silent|queso=cheese
GU gu|before e and i: g in go; the u is silent|guitarra=guitar`) },
  ],
};
