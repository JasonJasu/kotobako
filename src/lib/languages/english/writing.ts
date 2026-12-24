import { alphabet, letters, type Writing } from "../writing";

export const writing: Writing = {
  menu: "Alphabet",
  title: "English spelling and sounds",
  intro: "The 26 letters say little about how a word sounds, so these are the patterns worth knowing. Press one to hear the example.",
  tables: [
    alphabet(`A||/eɪ/; B||/biː/; C||/siː/; D||/diː/; E||/iː/; F||/ɛf/; G||/dʒiː/; H||/eɪtʃ/; I||/aɪ/; J||/dʒeɪ/; K||/keɪ/; L||/ɛl/; M||/ɛm/; N||/ɛn/; O||/oʊ/; P||/piː/; Q||/kjuː/; R||/ɑːr/; S||/ɛs/; T||/tiː/; U||/juː/; V||/viː/; W||/ˈdʌbəl juː/; X||/ɛks/; Y||/waɪ/; Z||/zɛd/, US /ziː/`),
    { title: "Consonants", letters: letters(`
th|/θ/: the tongue between the teeth, without voice|think
th|/ð/: the same with voice|this
sh|/ʃ/|ship
ch|/tʃ/; in some words /k/: school|chair
ph|/f/|phone
-ng|/ŋ/|sing
qu|/kw/|quick
c|/s/ before e, i and y, otherwise /k/|city
g|often /dʒ/ before e, i and y|giant
-tion|/ʃən/|station`) },
    { title: "Silent letters", letters: letters(`
kn-|the k is silent|know
wr-|the w is silent|write
-mb|the b is silent|climb
gh|silent, or /f/: laugh|night
-e|silent, but it changes the vowel: cap, cape|cape`) },
    { title: "Vowels", letters: letters(`
a_e, ai, ay|/eɪ/|rain
ee, ea|/iː/|see
i_e, igh|/aɪ/|light
o_e, oa|/əʊ/|home
u_e, ew|/juː/ or /uː/|cute
oo|/uː/, or /ʊ/ as in book|moon
ou, ow|/aʊ/; ow also /əʊ/: snow|house
oi, oy|/ɔɪ/|boy
er, ir, ur|/ɜː/|bird
a, e, o|without stress mostly /ə/, the most common sound of all|about`) },
    { title: "The ending -ed", letters: letters(`
-ed|/t/ after p, k, s, f, sh and ch|worked
-ed|/d/ after other sounds|played
-ed|/ɪd/ after t and d|wanted`) },
    { title: "The spelling -ough", about: "The same four letters, said in many ways.", letters: letters(`
though|/ðəʊ/, like go|though
through|/θruː/, like too|through
thought|/θɔːt/, like caught|thought
tough|/tʌf/, like stuff|tough
cough|/kɒf/, like off|cough`) },
  ],
};
