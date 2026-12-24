// What people look for in an English entry. Wiktionary starts with the oldest meaning, which is often one nobody uses any more.
import type { Arranged } from "../server";

// Small words, whose definitions are hard to understand, and words that start with a technical meaning: the word, how a meaning of the right entry starts, and what it means
const SMALL = new Map(`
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
consist|(obsolete) To be|to be made up: a week consists of seven days
`.trim().split("\n").map((line) => { const [word, start, meaning] = line.split("|"); return [word, { start, meaning }]; }));

// "(obsolete) To conquer", "(now rare) An opportunity"
const RARE = /^\((?!for non-|[^)]*except in archaic)[^)]*\b(?:obsolete|archaic|dated|rare|historical|historically|slang|dialectal)\b[^)]*\)/;

const everyday = (e: Arranged) => !RARE.test(JSON.parse(e.senses)[0]);

export function arrange<T extends Arranged>(form: string, entries: T[]): T[] {
  const sorted = entries.map((e) => {
    if (!e.senses.includes('"(')) return e;
    const all = (JSON.parse(e.senses) as string[]).map((s) => s.replace(/^\(heading(?:, [^)]*)?\) (?=.)/, "")), rare = all.filter((s) => RARE.test(s));
    return { ...e, senses: JSON.stringify(rare.length < all.length ? [...all.filter((s) => !RARE.test(s)), ...rare] : all) };
  });
  const small = SMALL.get(form), at = small ? entries.findIndex((e) => (JSON.parse(e.senses) as string[]).some((s) => s.startsWith(small.start))) : -1;
  const [first] = at < 0 ? [] : sorted.splice(at, 1), rest = [...sorted.filter(everyday), ...sorted.filter((e) => !everyday(e))];
  return first ? [{ ...first, senses: JSON.stringify([small!.meaning, ...JSON.parse(first.senses)]) }, ...rest] : rest;
}
