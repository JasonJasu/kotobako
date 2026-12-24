// Everyday words whose first meaning in Wiktionary is a rare one. Add a line when a word looks wrong.

// The entry to show first, by how its meaning starts
export const ENTRY: Record<string, string> = {
  "сім'я": "family", пара: "pair", дружина: "wife", приклад: "example", захід: "west", стан: "condition", рахунок: "bill", мати: "to have", ніж: "than", уряд: "government",
  свято: "holiday", гаразд: "okay", молодець: "well done", цікаво: "it is", холодно: "it is", тепло: "it is", шкода: "it's a pity", замок: "castle", так: "so", саме: "exactly", боліти: "to ache",
  байдуже: "does not", вік: "age", вихідний: "day off", коса: "A standard", привіт: "hello", ласка: "caress", кома: "comma",
};

// A better first meaning, by word and part of speech
const MEANINGS = `
в prep=in; at; into; to
у prep=in; at; into; to
на prep=on; onto; at; to; for
з prep=from; out of; since
за prep=behind; for; by; during; after
о prep=at (o'clock)
від prep=from; away from
до prep=to; until; before
для prep=for
по prep=along; around; by; each
через prep=through; across; because of; in (after some time)
про prep=about
чи particle=whether, if (also starts a question)
якщо conj=if
ж particle=after all; but (stresses the word before it)
ну intj=well; come on
я pron=I
ти pron=you (to someone you know well)
ми pron=we
ви pron=you (to several people, or politely to one)
вони pron=they
себе pron=oneself; myself, yourself, himself, herself
свій pron=one's own: my, your, his, her, our, their
свій det=one's own: my, your, his, her, our, their
кожен adj=every, each; everyone
жоден adj=no, none, not one
є verb=am, is, are; there is, there are
гривня noun=hryvnia (the currency of Ukraine)
кіт noun=cat; tomcat
та intj=yeah
людина noun=person, human being
дитина noun=child
робота noun=work, job
команда noun=team; crew; command, order
влада noun=power; the authorities, government
назва noun=name; title
площа noun=square (in a town); area
джерело noun=source; spring (of water)
глава noun=chapter; head (of a state)
північ noun=north; midnight
південь noun=south; noon
номер noun=number; hotel room; issue (of a magazine)
новина noun=news, a piece of news
рід noun=kind; family, clan; gender (in grammar)
жіночий adj=female, women's; feminine (in grammar)
чоловічий adj=male, men's; masculine (in grammar)
лист noun=letter (by post); leaf
клас noun=class; classroom; grade (at school)
заняття noun=lesson, class; activity, occupation
важко adv=with difficulty; heavily
важкий adj=heavy; difficult, hard
легко adv=easily; lightly
легкий adj=easy; light (in weight)
дорогий adj=expensive; dear
хліб noun=bread; grain
розклад noun=timetable, schedule; decomposition
рецепт noun=recipe; prescription
гриб noun=mushroom; fungus
горіх noun=nut; walnut
виноград noun=grapes; grapevine
закрити verb=to close, to shut; to cover
закривати verb=to close, to shut; to cover
фотографія noun=photograph, photo; photography
розумний adj=clever, intelligent; sensible
коричневий adj=brown
помаранчевий adj=orange (colour)
цирк noun=circus
двоюрідний adj=related as cousins (двоюрідний брат: male cousin)
електронний adj=electronic
пан noun=Mr; sir; gentleman; lord
сайт noun=website
грати verb=to play
піти verb=to go; to set off
провести verb=to conduct, to hold (an event); to spend (time); to see off
проводити verb=to conduct, to hold (an event); to spend (time); to see off
повернутися verb=to return, to come back; to turn
повертатися verb=to return, to come back; to turn
повернути verb=to return, to give back; to turn
повертати verb=to return, to give back; to turn
термін noun=term (a word); deadline, period
виступати verb=to perform; to give a speech; to step forward
виступити verb=to perform; to give a speech; to step forward
скласти verb=to make up, to compose; to pass (an exam); to fold
складати verb=to make up, to compose; to take (an exam); to fold
виглядати verb=to look, to appear; to look out
потрібно adj=it is necessary; one must, one needs
треба adj=it is necessary; one must, one needs
варто adj=it is worth; one should
звичайний adj=ordinary, usual
звичайно adv=of course; usually
захоплення noun=enthusiasm, passion; delight; capture
марка noun=stamp (for post); brand
індекс noun=index; postcode
похід noun=hike; campaign
пропуск noun=pass (that lets you in); omission; absence
зріст noun=height (of a person); growth
дзвонити verb=to ring; to phone
подзвонити verb=to phone; to ring
запрошення noun=invitation
викладати verb=to teach (at a university); to lay out
курити verb=to smoke
аудиторія noun=classroom, lecture hall; audience
святкувати verb=to celebrate
затишний adj=cosy; sheltered
середній adj=middle; average
саме particle=exactly, just
то conj=then, in that case
особливий adj=special, particular
дуже adv=very; very much
число noun=number; date (day of the month)
перерва noun=break, pause
склад noun=composition; warehouse; syllable
контакт noun=contact
сума noun=sum, amount
стаття noun=article
родовий adj=genitive (in grammar); ancestral
вітати verb=to greet, to welcome; to congratulate
привітати verb=to greet, to welcome; to congratulate
впасти verb=to fall
падати verb=to fall
чистий adj=clean; pure
незвичайний adj=unusual
важливо adv=it is important; importantly
неможливо adv=it is impossible; impossibly
шия noun=neck
колія noun=railway track; rut
робочий adj=working, work
керівництво noun=leadership, management; guide, manual
виступ noun=performance; speech; projection
мережа noun=network; net
слід noun=trace; footprint
тур noun=tour; round
край noun=edge; land, region
корпус noun=building (one of several); corps; torso
камера noun=camera; cell (in a prison)
видати verb=to issue, to publish; to give out
видавати verb=to issue, to publish; to give out
впливати verb=to influence, to affect
вбити verb=to kill
вбивати verb=to kill
штучний adj=artificial
запис noun=recording; note, entry
рак noun=cancer; crayfish
навантаження noun=load, workload
поділитися verb=to share; to divide
куля noun=ball; bullet
садок noun=garden; kindergarten
випасти verb=to fall out
поки conj=while; until
під'їзд noun=entrance (of a block of flats)
хвилюватися verb=to worry, to be nervous
повести verb=to lead
лавка noun=bench; shop
білизна noun=underwear; linen
прийом noun=reception; method
підвести verb=to let down; to bring up to
отруєння noun=poisoning
`;
export const PLAIN: Record<string, string> = Object.fromEntries(MEANINGS.trim().split("\n").map((line) => line.split("=")));

// Listed on their own too, but better known as forms: стала isn't "constant"
export const AS_FORM = new Set("ту став стала групі особо меж посад кілько жила їх імені".split(" "));
// Forms of two words, where the more common word isn't the one that is meant
export const FORM_OF: Record<string, string> = {
  їх: "вони", меж: "межа", стане: "стати", живу: "жити", живе: "жити", діє: "діяти", заяви: "заява", складе: "скласти", тривала: "тривати", передам: "передати", подам: "подати",
  судові: "судовий", світові: "світовий", газові: "газовий", податкові: "податковий",
};
