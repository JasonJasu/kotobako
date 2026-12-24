import { alphabet, letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Alphabet",
  title: "French letters and sounds",
  intro: "Accents, and letters that sound different from English. Press one to hear the example.",
  tables: [
    alphabet(`A|a|ah; B|bé|bay; C|cé|say; D|dé|day; E|e|uh; F|effe|eff; G|gé|zhay; H|hache|ash; I|i|ee; J|ji|zhee; K|ka|kah; L|elle|ell; M|emme|emm; N|enne|enn; O|o|oh; P|pé|pay; Q|cu|kü; R|erre|air; S|esse|ess; T|té|tay; U|u|ü: ee with rounded lips; V|vé|vay; W|double vé|doo-bluh vay; X|ixe|eeks; Y|i grec|ee grek; Z|zède|zed`),
    { title: "Accents and extra letters", letters: letters(`
É é|like ay in day, but short|été=summer
È è, Ê ê|e in bed|mère=mother
Ë ë, Ï ï|two dots: both vowels are heard|Noël=Christmas
À à, Ù ù|the same sound; they tell words apart|où=where
Â â, Î î, Ô ô, Û û|often where an s was lost, as in hospital|hôpital=hospital
Ç ç|s in sun, before a, o and u|garçon=boy
Œ œ|o and e written as one|sœur=sister`) },
    { title: "Vowels", letters: letters(`
u|say ee with rounded lips|tu=you
ou|oo in moon|vous=you (polite, or several people)
oi|wa|moi=me
ai, ei|e in bed|lait=milk
au, eau|o in more|eau=water
eu, œu|say e with rounded lips|deux=two
ui|a quick u and ee|nuit=night`) },
    { title: "Through the nose", about: "The n or m isn't heard, but the vowel goes through the nose.", letters: letters(`
an, en|a in father|enfant=child
on|o in more|bon=good
in, ain, ein|a in cat|pain=bread
un|for many people the same as in|lundi=Monday
ien|ya in yak|bien=well`) },
    { title: "Consonants", letters: letters(`
ch|sh in shop|chat=cat
j, ge|s in pleasure|jour=day
c, g|before e, i and y: s, and the s in pleasure|cinéma=cinema
gn|ny in canyon|montagne=mountain
ill|y in yes|fille=girl
qu|k|quatre=four
r|in the throat|rouge=red
h|silent|homme=man`) },
    { title: "At the end of a word", letters: letters(`
-s -t -d -x -p|usually silent|petit=small
-e|silent, but the consonant in front of it is heard|petite=small (feminine)
-er -ez|like é|parler=to speak
-ent|silent in verbs|ils parlent=they speak`) },
  ],
};
