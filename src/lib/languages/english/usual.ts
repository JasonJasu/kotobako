// What people look for in an English entry. Wiktionary starts with the oldest meaning, which is often one nobody uses any more.
import type { Arranged } from "../server";
import { oldLast, usualFirst, usualMeanings } from "../shared";
import { MEANINGS } from "./meanings";

// Small words, whose definitions are hard to understand, and words that start with a technical meaning: the word, how a meaning of the right entry starts, and what it means
export const SMALL = usualMeanings(`
a|An unspecified|one thing or person, but not a particular one: a book
an|Used before a vowel|the same as "a", before a vowel sound: an apple
the|...because|says that a particular one is meant: the book on the table
as|In the (same)|in the same way that; while; because
at|In, near|says where or when: at home, at six o'clock
by|Near or next|next to; done or made by someone; not later than
for|Towards|meant for someone or something; because of; during: a gift for you, for two hours
from|Used to indicate|says where something starts or comes from
of|(now obsolete|belonging to; containing; about: the end of the day, a cup of tea
on|Positioned at the upper|touching the top or the surface of; also says when: on the table, on Monday
off|In a direction|away from; no longer on
over|Above; higher|above; across; more than
to|In the direction|towards; also stands before a verb: go to school, want to go
with|Against|together with; having; using: with a friend, with a pen
without|Not having|not having; not doing
about|In a circle|on the subject of; more or less
and|Used simply|joins words and sentences: bread and butter
but|However, although|however; on the other hand
because|By or for|for the reason that
since|From the time|from a time in the past until now; because
than|Used in comparisons|stands before what something is compared with: bigger than a cat
though|Despite the fact|although; however
while|During the same|during the time that; although
so|As a result|for that reason; very; in this way
that|(demonstrative) The (thing|the one over there or just mentioned; also joins sentences: I know that it's true
it|The third-person|the thing, animal or situation that is meant
he|(personal) A person|the man, boy or male animal that is meant
she|(personal) The female|the woman, girl or female animal that is meant
they|(the third-person|the people or things that are meant
we|Excluding|I and one or more other people
you|(object pronoun)|the person or people someone speaks to
me|As the object|I, after a verb or a preposition: she saw me, with me
him|With dative|he, after a verb or a preposition: I saw him, with him
us|Me and|we, after a verb or a preposition: they saw us, with us
them|(in the plural)|they, after a verb or a preposition: I saw them, with them
mine|Used predicatively|the one that belongs to me
any|One at all|one or some, it doesn't matter which
other|Not the one|not this one, but a different one; the second of two
most|The greater part|nearly all; more than all others: most people, the most money
less|A smaller amount|a smaller amount; not as much
own|Belonging to|belonging to that person and nobody else: my own room
what|(interrogative) Which|asks for a thing or for information: what is this?
why|(interrogative)|asks for the reason
how|(interrogative|asks in what way, or how much: how does it work?
be|Used with past|to exist; to have a name, a quality or a place: I am Ann, it is cold
do|A syntactic|to carry out; also makes questions and negatives: do your work, do you know?
can|(auxiliary|to be able to; to be allowed to
could|Used as a past|was able to; is perhaps possible; a polite "can"
will|Used to express|says that something is going to happen: it will rain
would|Used to form|says what happens if something else does; a polite "will": I would go if I could
shall|Used before|will; also asks what someone thinks: shall we go?
should|Used to issue|says that something is right or a good idea: you should rest
may|(obsolete) To be|says that something is possible or allowed: it may rain
might|Used to indicate|says that something is possible: it might rain
must|To do as|to have to; also says that something is surely true
just|Only, simply|only; a moment ago; exactly
even|(archaic) Exactly|says that something is surprising: even a child can do it
still|Without motion|up to now and going on: it is still raining
yet|In negative|up to now: not yet; also "already" in questions
ever|(formal or|at any time: have you ever been there?
only|Without others|and no more; and nobody or nothing else
too|(focus)|also; more than is good: me too, too hot
now|At the present|at this moment
use|To employ|to do something with a tool or a thing: use a pen
need|To have an|must have; to require
say|To pronounce|to speak words
tell|(archaic outside|to let someone know something in words
look|As an intransitive|to turn your eyes to something; to seem
good|Acting in|of high quality; pleasant; kind
time|The inevitable|what clocks and calendars measure
interest|(finance) The price|the wish to know or learn more about something
idea|(philosophy)|a thought or a plan in someone's mind
light|(physics)|what the sun and lamps give, so that people can see
matter|(physics)|a subject or a problem; what things are made of
degree|(education)|a unit for temperature and for angles; what students get at the end of university
party|(law)|a gathering where people eat, drink and have fun
letter|A symbol|a sign of the alphabet, such as A or B; a written message to someone
free|(social)|costing nothing; able to do what one wants; not busy
great|(often literary|very good; very big or important
fair|(original sense|treating everyone in the same, right way
regular|(Christianity)|happening again and again at the same times; usual
nervous|(obsolete) Full|worried or a little afraid
energetic|(sciences)|full of energy; active
inspiration|(physiology)|someone or something that gives a person a new idea
panic|Overwhelming fear|sudden, very strong fear
sentence|(dated) The decision|words that belong together, from a capital letter to a full stop; a punishment given by a court
physical|(obsolete) Pertaining|of the body; that can be seen and touched
hazard|Chance|something dangerous
address|(obsolete) Guidance|where someone lives, or where a message goes: a street and a number, an email address
account|(accounting)|an arrangement with a bank or a website; a description of what happened
actor|(obsolete, law)|a person who plays a part in a film or a play
AM|Initialism of anno|in the morning: 9 AM
PM|Initialism of post|in the afternoon or evening: 3 PM
pm|Alternative form|in the afternoon or evening: 3 pm
PC|Initialism of politically|a personal computer
area|(mathematics)|a part of a place; the size of a surface
arm|(anatomy)|the part of the body between the shoulder and the hand
average|(statistics)|the usual amount; all numbers added up and divided by how many there are
award|(law)|a prize
bike|Clipping of|a bicycle
bug|(entomology)|a small insect; a mistake in a computer program
bury|(figurative|to put someone or something under the ground
cafe|Alternative form|a place to drink coffee and eat something small
circle|(geometry)|a round shape
college|(education)|a school for students after secondary school
deal|(obsolete) A division|an agreement, often in business; also in "a great deal", a lot
debate|(reciprocal)|to discuss a subject, with arguments for and against
develop|(transitive or|to grow, or to make something grow, over time
disco|(now UK|a place or a party where people dance to pop music
door|(architecture)|what is opened to go into a room or a building
face|(anatomy)|the front of the head
fast|(dated) Firmly|quick; moving or happening at high speed
fix|(obsolete) To pierce|to repair; to make something stay in its place
focus|(optics)|what gets the most attention
guy||(informal) a man; (in the plural) people
place||a particular spot, building, town or area; to put
serve||to give people food or drink; to work for; to be useful
capital||the city with the government of a country; money for a business; a large letter such as A
solution||the answer to a problem; a liquid with something dissolved in it
final||last; the last game of a competition
view||what can be seen from a place; an opinion
strike||to hit; to stop work as a protest
cook||to prepare food by heating it; a person who does so
fly||to move through the air; a small insect
corn||maize, a tall plant with yellow seeds; (UK) any grain, such as wheat
google|To search for|to look for something on the internet
globe|(medicine)|a ball with a map of the world on it; the world
gold|(chemistry)|a yellow metal that costs a lot
ham|(anatomy)|salted or smoked meat from the leg of a pig
heart|(anatomy)|the organ that pumps blood; where feelings are said to come from
ill|(obsolete) Evil|not healthy; sick
issue|(military|a subject or a problem that people talk about; one copy of a magazine
knee|(anatomy)|the middle joint of the leg
lady|(historical)|a polite word for a woman
leg|(anatomy)|the part of the body used to stand and walk
mail|(now regional)|letters and parcels; messages sent by email
mark|(heading, obsolete)|a spot or a line on something; a number or letter that says how good work is
mouth|(anatomy)|the part of the face used to eat and speak
neck|(anatomy)|the part of the body between the head and the shoulders
plant|(botany)|a living thing with leaves and roots, such as a flower or a tree
pray|(religion)|to speak to a god
prince|(now archaic|the son of a king or a queen
rate|(obsolete) The worth|how fast or how often something happens; a price for one unit
relaxed|(obsolete, physiology)|calm; not worried
romantic|(chiefly historical)|about love
seed|(agriculture)|the small part of a plant that a new one grows from
ship|(nautical)|a large boat
soap|(chemistry)|used with water to wash
square|(geometry)|a shape with four equal sides; an open place in a town
style|(historical)|the way something is done, made or worn
sun|(astronomy)|the star that gives the earth its light and warmth
telephone|(telephony)|a device to talk with someone who is far away
turkey|(originally|a large bird that is kept for its meat
unit|(mathematics)|one thing, or one part of a whole; an amount used to measure, such as a metre
whatever|(interrogative) What ever|anything; no matter what
win|(obsolete) To conquer|to be the best in a game or a contest; to get as a prize
word|(semantics)|letters or sounds that mean something together
worst|(for non-slang|worse than all the others
Boston|A town and borough|a large city in the northeast of the United States, the capital of Massachusetts
China|A cultural region|a large country in East Asia; its capital is Beijing
America|A supercontinent|the United States, a country; also North and South America together
Chad|A country in Central
Arctic|Pertaining to the northern|of the region around the North Pole
Korea|A geographic region|South Korea and North Korea, two countries in East Asia
Asian|Of, relating to or from Asia
British|Of Britain
Irish|Pertaining to or originating
Pluto|The largest dwarf planet
Neptune|The eighth and furthest
Amazon|A river in South America
Andes|Synonym of|the long mountain range in the west of South America
Far East|A geographical region of Asia
Algeria|The People|a country in North Africa; its capital is Algiers
Tunisia|The Republic of|a country in North Africa; its capital is Tunis
Benin|Republic of Benin|a country in West Africa; its capital is Porto-Novo
Botswana|The Republic of|a country in Southern Africa; its capital is Gaborone
Eritrea|The modern State|a country in East Africa; its capital is Asmara
UK|Initialism of United Kingdom|the United Kingdom: England, Scotland, Wales and Northern Ireland
Holland|the Netherlands|the Netherlands, though it is really only a part of that country
Persia|Iran, a country|the old name of Iran
Prussia|A geographical area|a former state in what is now Germany, Poland and Russia
Alabama|A state of
Colorado|A state in
Delaware|The first state
Montana|A state in
Manhattan|A borough
Miami|A city, the county seat of Miami|a large city in Florida, in the United States
Santiago|The capital city of Chile
Rio de Janeiro|A municipality|a large city on the coast of Brazil
Hiroshima|The capital city
Kyoto|The capital city
Quran|Alternative form|the holy book of Islam
Koran|Dated spelling|the holy book of Islam
Valentine's Day|Synonym of|February 14, a day for people in love
Olympics|Synonym of|a large sports event for athletes from all over the world, held every two years
consist|(obsolete) To be|to be made up: a week consists of seven days
`);

// Australia is an island in its first meaning, and a country in its second
function countryFirst<T extends Arranged>(entries: T[]): T[] {
  const [first, ...rest] = entries;
  if (!first) return entries;
  const senses: string[] = JSON.parse(first.senses), at = senses.findIndex((s) => /^A country (?:in|consisting)\b/.test(s));
  return at < 1 ? entries : [{ ...first, senses: JSON.stringify([senses[at], ...senses.filter((_, i) => i !== at)]) }, ...rest];
}

export function arrange<T extends Arranged>(form: string, entries: T[]): T[] {
  return usualFirst(SMALL, form, entries) ?? usualFirst(MEANINGS, form, entries) ?? countryFirst(oldLast(entries));
}
