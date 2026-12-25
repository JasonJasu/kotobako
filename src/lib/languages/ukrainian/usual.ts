// Everyday words whose first meaning in Wiktionary is a rare one. Add a line when a word looks wrong.
import { usualMeanings } from "../shared";

// The entry to show first, by how its meaning starts
export const ENTRY: Record<string, string> = {
  "сім'я": "family", пара: "pair", дружина: "wife", приклад: "example", захід: "west", стан: "condition", рахунок: "bill", мати: "to have", ніж: "than", уряд: "government",
  свято: "holiday", гаразд: "okay", молодець: "well done", цікаво: "it is", холодно: "it is", тепло: "it is", шкода: "it's a pity", замок: "castle", так: "so", саме: "exactly", боліти: "to ache",
  байдуже: "does not", вік: "age", вихідний: "day off", привіт: "hello", ласка: "caress", кома: "comma",
  полягати: "to consist", очко: "point", супутник: "satellite", ген: "gene", тікати: "to run away", рація: "walkie-talkie", покидати: "to leave", вернути: "to return", блок: "block", загін: "unit", чутно: "it is", терен: "land", верства: "layer", майя: "Maya (people)", господарський: "economic",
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
рід noun=family, clan; kind; gender (in grammar)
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
потрібно adv=it is necessary; one must, one needs
треба adv=it is necessary; one must, one needs
варто adv=it is worth; one should
звичайний adj=ordinary, usual
звичайно adv=of course; usually
захоплення noun=enthusiasm, passion; delight; capture
марка noun=stamp (for post); brand
індекс noun=index; postcode (поштовий індекс)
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
садок noun=garden, orchard; kindergarten (дитячий садок)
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
виявити verb=to discover, to detect; to reveal
виявляти verb=to discover, to detect; to reveal
забезпечення noun=provision, supply; security
показник noun=indicator, index
загроза noun=threat, danger
низка noun=series, number (of things); string (of beads)
приміщення noun=room, premises
господарство noun=economy; farm; household
черговий adj=next, another; on duty
підстава noun=grounds, reason; basis
призначити verb=to appoint; to set, to assign
призначати verb=to appoint; to set, to assign
збільшення noun=increase; magnification
частка noun=share, part; fraction
галузь noun=branch, field, industry
точка noun=point; dot, period, full stop
доля noun=fate, destiny; share
внести verb=to bring in; to contribute; to enter (in a list)
вносити verb=to bring in; to contribute; to enter (in a list)
ввести verb=to introduce, to bring in; to enter (data)
огляд noun=review, overview; inspection
випуск noun=release; issue (of a magazine); graduating class
одиниця noun=unit; one (the number)
ефір noun=air, broadcast (on the air); ether
поширення noun=spread, distribution
спрямований adj=directed, aimed (at)
привід noun=reason, pretext, occasion
розрахунок noun=calculation; payment, settlement
двір noun=yard, courtyard; court
довести verb=to prove; to bring, to lead (to)
доводити verb=to prove; to bring, to lead (to)
становище noun=situation, position
скорочення noun=reduction, cut; abbreviation
вкласти verb=to invest; to put in
вкладати verb=to invest; to put in
препарат noun=medicine, drug; preparation
оперативний adj=prompt, quick; operational
дух noun=spirit; breath
захопити verb=to seize, to capture; to fascinate
захоплювати verb=to seize, to capture; to fascinate
зазнати verb=to suffer, to experience, to undergo
космічний adj=space; cosmic
експлуатація noun=operation, use; exploitation
власне adv=actually, in fact; properly
ліквідація noun=elimination; liquidation
внесок noun=contribution; instalment
вступ noun=introduction; entry
виклик noun=challenge; call
допустити verb=to allow, to admit; to assume
допускати verb=to allow, to admit; to assume
встигти verb=to manage, to have time (to do something)
забити verb=to hammer in; to score (a goal)
забивати verb=to hammer in; to score (a goal)
білок noun=protein; egg white
вказаний adj=indicated, specified
впродовж prep=during, throughout
належний adj=proper, due; belonging (to)
цар noun=tsar, king
припадати verb=to fall on (a date); to fall to
баланс noun=balance
оточення noun=surroundings, environment; encirclement
графік noun=schedule; graph, chart
переконання noun=conviction, belief; persuasion
труба noun=pipe, tube; chimney; trumpet
здатися verb=to surrender, to give up; to seem
ключовий adj=key, crucial
реалізація noun=implementation; sale
звільнити verb=to free, to release; to dismiss (from a job)
звільняти verb=to free, to release; to dismiss (from a job)
звільнення noun=release, liberation; dismissal (from a job)
перенести verb=to carry over; to postpone; to endure
переносити verb=to carry over; to postpone; to endure
попередження noun=warning; prevention
попередити verb=to warn; to prevent
попереджати verb=to warn; to prevent
підвищити verb=to raise, to increase
підвищувати verb=to raise, to increase
знизити verb=to lower, to reduce
знижувати verb=to lower, to reduce
хода noun=gait, walk, step
щеплення noun=vaccination; grafting
пільга noun=benefit, privilege, reduced price
колона noun=column
водойма noun=body of water, reservoir
течія noun=current, flow; trend
позбутися verb=to get rid (of); to lose
воротар noun=goalkeeper; gatekeeper
відзнака noun=award, distinction; mark
розкрити verb=to reveal, to uncover; to open
розкривати verb=to reveal, to uncover; to open
ділитися verb=to share; to be divided
кільце noun=ring; hoop
виставити verb=to exhibit; to put out
виставляти verb=to exhibit; to put out
відхилити verb=to reject, to turn down; to push aside
виділити verb=to single out, to select; to allocate
виділяти verb=to single out, to select; to allocate
катер noun=motorboat, launch
перерахувати verb=to list, to count; to transfer (money)
перераховувати verb=to list, to count; to transfer (money)
переказ noun=retelling; money transfer
відігравати verb=to play (a role); to win back
охопити verb=to cover, to include; to seize (of a feeling)
охоплювати verb=to cover, to include; to seize (of a feeling)
перспективний adj=promising; perspective
батарея noun=battery; radiator
бодай particle=at least
полотно noun=linen, cloth; canvas
відгук noun=review, response; echo
завести verb=to start (an engine); to get (a pet); to lead into
присвоїти verb=to award, to assign; to appropriate
спиратися verb=to lean (on), to rely (on)
витягти verb=to pull out; to stretch out
витягнути verb=to pull out; to stretch out
владний adj=commanding; of the authorities
дочекатися verb=to wait until (it comes)
поширювати verb=to spread; to widen
поширити verb=to spread; to widen
засуджувати verb=to condemn; to convict
засудити verb=to condemn; to convict
зводити verb=to build, to erect; to bring together
звести verb=to build, to erect; to bring together
струм noun=electric current
викласти verb=to set out, to explain; to lay out
закритися verb=to close, to shut; to cover oneself
видалити verb=to delete, to remove
рідкий adj=liquid; thin, sparse; rare
розв'язати verb=to solve; to untie
знести verb=to demolish; to endure; to carry away
пекло noun=hell; scorching heat
послідовний adj=consistent; consecutive
відрядження noun=business trip; assignment
хвилювати verb=to worry, to excite; to ripple
хвилювання noun=worry, excitement; waves
дитсадок noun=kindergarten
абітурієнт noun=applicant (to a university); school leaver
відпрацювати verb=to work off (a debt); to make up for (lost time)
відставати verb=to fall behind; to come off
годитися verb=to be suitable
піднести verb=to raise, to lift; to present
стрілка noun=arrow; hand (of a clock)
наступати verb=to come, to set in; to advance; to step on
наступити verb=to come, to set in; to step on
бруд noun=dirt; mud
чергування noun=duty, shift; alternation
душевний adj=heartfelt, sincere; mental
вертатися verb=to return, to come back
пересадка noun=change (of trains); transplant
анекдот noun=joke; anecdote
передумати verb=to change one's mind; to think over
імовірний adj=probable, likely
запізнення noun=delay, being late
забруднений adj=polluted; dirty
новинка noun=novelty, new product; piece of news
натиснути verb=to press
пов'язати verb=to connect, to link; to tie
пов'язувати verb=to connect, to link; to tie
робитися verb=to become; to be done
взятися verb=to set about, to take up; to take hold (of)
сполучення noun=connection, transport link; combination
порятунок noun=rescue, salvation
вжити verb=to use; to take (measures)
вживати verb=to use; to consume
суттєво adv=significantly; essentially
розташовуватися verb=to be located; to settle down
розташуватися verb=to be located; to settle down
лікарняний adj=hospital
кубок noun=cup (a trophy); goblet
слідство noun=investigation, inquiry
відміна noun=difference; cancellation
танок noun=dance
виведення noun=withdrawal, removal
автомат noun=machine (vending, slot); automatic rifle
виш noun=university, college
дума noun=thought; duma (a council; an epic song)
витік noun=leak; source (of a river)
збігатися verb=to coincide; to run together
збігтися verb=to coincide; to run together
висувати verb=to put forward, to nominate; to push out
рівність noun=equality; evenness
розміщуватися verb=to be located; to take a seat
відбувати verb=to serve (a sentence); to depart
провадити verb=to conduct, to carry on
зумовити verb=to cause, to bring about; to stipulate
соборний adj=cathedral; united
чергувати verb=to be on duty; to alternate
махнути verb=to wave
рельєф noun=relief, terrain
відмінити verb=to cancel, to abolish; to change
приписувати verb=to attribute, to ascribe; to prescribe
розводити verb=to breed; to dilute; to separate
радник noun=adviser; councillor
провал noun=failure; collapse
шайба noun=puck (in ice hockey); washer
застава noun=pledge, deposit; bail
профілактика noun=prevention
трубка noun=tube; pipe; receiver (of a telephone)
видання noun=edition, publication
божий adj=God's, divine
сервіс noun=service
покриття noun=covering, coating; coverage
священик noun=priest
коса noun=plait, braid; scythe
князь noun=prince; duke
княгиня noun=princess; duchess
товариство noun=society, association; company
околиця noun=outskirts; surroundings
виповнитися verb=to turn (an age); to be filled
ледь adv=barely, hardly
ледве adv=barely, hardly
жир noun=fat, grease
посмішка noun=smile
горілка noun=vodka
чарка noun=small glass (for spirits)
халат noun=dressing gown; coat (for work)
візерунок noun=pattern
апаратура noun=equipment, apparatus
доти adv=until then; as long as
шкіряний adj=leather
кохати verb=to love
кольоровий adj=coloured, colour; colourful
капелюх noun=hat
порада noun=advice, a piece of advice
добрий adj=good; kind
кафедра noun=department (of a university); pulpit
`;
export const PLAIN: Record<string, string> = Object.fromEntries(MEANINGS.trim().split("\n").map((line) => line.split("=")));

// Listed on their own too, but better known as forms: стала isn't "constant"
export const AS_FORM = new Set("ту став стала групі особо меж посад кілько жила їх імені названий поставлений кола".split(" "));
// Forms of two words, where the more common word isn't the one that is meant
export const FORM_OF: Record<string, string> = {
  їх: "вони", меж: "межа", стане: "стати", живу: "жити", живе: "жити", діє: "діяти", заяви: "заява", складе: "скласти", тривала: "тривати", передам: "передати", подам: "подати",
  судові: "судовий", світові: "світовий", газові: "газовий", податкові: "податковий",
};

// Words where Wiktionary starts with a rarer meaning: the word, how the meaning to start with begins, and what to say instead of it.
// Without a beginning, the last part comes before the meanings of the first entry.
export const USUAL_MEANING = usualMeanings(`
акція|action|campaign, action; special offer; share (of a company)
базовий|basic
вести||to lead; to drive
вивчити|to learn
вирішити||to decide; to solve
вихідний||day off; (plural) weekend
вищий||higher; taller
виявитися|to turn out
водити||to drive; to lead
вправа|exercise
вступати||to enter; to join
вступити||to enter; to join
відділ|department
відпустка|vacation|holiday, leave
готувати||to prepare; to cook
грубий||rude; rough
гурт|band|band, group
далі||further; next
дзвінок|call|call; bell
дивний|strange
дивно|strangely
доглядати|take care|to take care of, to look after
досить||enough; quite
дотримуватися|to abide|to keep to, to follow (rules)
дурниця|nonsense
забрати|to collect|to take away; to pick up
зайнятий|busy|busy; occupied
запропонувати||to offer; to suggest
захистити|to protect
захоплюватися|to enthuse|to admire; to be keen on
збиратися|to be going|to be going to; to gather
згадувати||to remember; to mention
злий|angry|angry; evil
знак|sign
кабінет|office
керівник|manager|head, manager
кинути||to throw; to quit
крапка||dot; full stop
кулька|balloon
минулий|last|last; past
міняти|to change|to change; to exchange
навчання|studying|studies, learning; teaching
народний|folk
ніжка|leg (of|leg (of furniture)
певний||certain; sure
перелік|list
плита||stove, cooker; slab
повністю|completely
погляд||look; view
подзвонити|to ring, to call|to phone, to call
поділяти|to share
політика|politics|politics; policy
пригода|adventure
пропонувати||to offer; to suggest
підходити||to come up; to suit, to fit
розділ|part, chapter|chapter, section
розлучитися|to divorce
рудий|red, ginger|ginger, red-haired
рівно|exactly|exactly; evenly
ріг||corner; horn
складатися|to consist
складно|complicated|(it is) difficult; in a complicated way
смішно|amusing|(it is) funny
співбесіда|interview
співробітник|employee
страшний|scary|scary; terrible
страшно|frightful|(it is) scary; terribly
сільський|rural|rural, country; village
форум|forum (a
ходити|to walk|to walk, to go (regularly)
чудово||wonderfully; great
шафа|wardrobe|wardrobe; cupboard
щастя||happiness; luck
ялинка|Christmas tree
Миколаїв|Mykolaiv (a city
`);
