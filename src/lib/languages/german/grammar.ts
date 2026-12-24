// German grammar from A1 to B1. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
der / die / das|the; every noun is masculine, feminine or neuter|der + masculine, die + feminine, das + neuter; die + every plural|[Der] Tisch ist neu.=The table is new.|[Das] Kind schläft.=The child is sleeping.
ein / eine|a; an|ein + masculine or neuter, eine + feminine|Das ist [ein] Hund.=That is a dog.|Ich habe [eine] Frage.=I have a question.
sein …|to be|ich bin, du bist, er ist, wir sind, ihr seid, sie sind|Ich [bin] müde.=I am tired.|Wir [sind] zu Hause.=We are at home.
haben …|to have|ich habe, du hast, er hat, wir haben, ihr habt, sie haben|Ich [habe] zwei Brüder.=I have two brothers.|Sie [hat] keine Zeit.=She has no time.
-e, -st, -t, -en (Präsens)|the endings of verbs in the present|ich -e, du -st, er -t, wir -en, ihr -t, sie -en|Ich [lerne] Deutsch.=I am learning German.|Er [wohnt] in Berlin.=He lives in Berlin.
Verb an zweiter Stelle|in a statement, the verb always comes second|first part + verb + subject + rest|Heute [gehe] ich ins Kino.=Today I am going to the cinema.|Morgen [kommt] meine Schwester.=My sister is coming tomorrow.
Kommst du …? (Ja/Nein-Frage)|a yes or no question|verb + subject + rest|[Kommst] du mit?=Are you coming along?|[Haben] Sie Hunger?=Are you hungry?
nicht …|not|after the verb and a definite object, before the word it is about|Ich verstehe das [nicht].=I don't understand that.|Das ist [nicht] teuer.=That is not expensive.
kein / keine|no; not a; not any|kein + noun, with the endings of ein|Ich habe [kein] Auto.=I don't have a car.|Das ist [keine] gute Idee.=That is not a good idea.
den / einen (Akkusativ)|the; a, for the object. Only the masculine changes|der becomes den, ein becomes einen|Ich sehe [den] Mann.=I see the man.|Er kauft [einen] Computer.=He is buying a computer.
möchte …|would like|möchte + noun; möchte … + infinitive at the end|Ich [möchte] einen Kaffee.=I would like a coffee.|Wir [möchten] bezahlen.=We would like to pay.
können …|can; to be able to|kann … + infinitive at the end|Ich [kann] gut schwimmen.=I can swim well.|[Kannst] du mir helfen?=Can you help me?
auf-, an-, mit- (trennbare Verben)|verbs whose first part goes to the end|verb … + first part|Ich stehe um sieben Uhr [auf].=I get up at seven.|Der Film fängt gleich [an].=The film is about to start.`,
  2: `
mit, nach, bei, von, zu + Dativ|the dative always follows these|dem + masculine or neuter, der + feminine, den + plural|Ich fahre mit [dem] Bus.=I am going by bus.|Sie kommt von [der] Arbeit.=She is coming from work.
für, ohne, durch, gegen, um + Akkusativ|the accusative always follows these|den + masculine; die and das don't change|Das Geschenk ist für [den] Lehrer.=The present is for the teacher.|Wir gehen durch [den] Park.=We are walking through the park.
in, an, auf (wo? wohin?)|dative for where something is, accusative for where it goes|wo? + dative; wohin? + accusative|Das Buch liegt auf [dem] Tisch.=The book is on the table.|Ich lege das Buch auf [den] Tisch.=I put the book on the table.
haben + ge- (Perfekt)|what happened, when speaking|haben … + past participle at the end|Ich habe Brot [gekauft].=I bought bread.|Hast du gut [geschlafen]?=Did you sleep well?
sein + ge- (Perfekt)|what happened, for verbs of moving and changing|sein … + past participle at the end|Wir sind nach Köln [gefahren].=We went to Cologne.|Er ist gestern [angekommen].=He arrived yesterday.
war / hatte|was; had|war for sein, hatte for haben|Das Essen [war] gut.=The food was good.|Ich [hatte] keine Zeit.=I had no time.
weil …|because|weil … + verb at the end|Ich bleibe zu Hause, [weil] ich krank bin.=I am staying at home because I am ill.|Er lernt Deutsch, [weil] er in Wien arbeitet.=He is learning German because he works in Vienna.
dass …|that|dass … + verb at the end|Ich glaube, [dass] er recht hat.=I think that he is right.|Es ist schön, [dass] du da bist.=It is nice that you are here.
wenn …|if; when; whenever|wenn … + verb at the end|[Wenn] es regnet, nehme ich den Bus.=When it rains, I take the bus.|Ruf mich an, [wenn] du Zeit hast.=Call me if you have time.
müssen / dürfen / sollen|must; may; should|muss, darf or soll … + infinitive at the end|Ich [muss] morgen arbeiten.=I have to work tomorrow.|Hier [darf] man nicht rauchen.=You may not smoke here.
-er als|compares two things|adjective + er + als|Berlin ist [größer als] Bonn.=Berlin is bigger than Bonn.|Heute ist es [kälter als] gestern.=Today it is colder than yesterday.
am -sten|the most|am + adjective + sten|Im Juli ist es [am heißesten].=It is hottest in July.|Ich trinke [am liebsten] Tee.=I like tea best.
mir / dir / ihm|to me; to you; to him|the dative of ich, du and er|Das Buch gehört [mir].=The book belongs to me.|Kannst du [ihm] helfen?=Can you help him?
sich …|oneself|ich mich, du dich, er sich, wir uns, ihr euch, sie sich|Ich freue [mich] auf den Urlaub.=I am looking forward to the holiday.|Er wäscht [sich] die Hände.=He is washing his hands.`,
  3: `
um … zu|in order to|um … + zu + infinitive|Ich spare, [um] ein Auto zu kaufen.=I am saving to buy a car.|Sie ging in die Stadt, [um] einzukaufen.=She went into town to do some shopping.
zu + Infinitiv|to do something|zu + infinitive at the end; aufzustehen when the verb splits|Es ist schwer, früh [aufzustehen].=It is hard to get up early.|Ich habe vergessen, dich [anzurufen].=I forgot to call you.
der / die / das (Relativsatz)|who; which; that|comma + der, die or das … + verb at the end|Das ist der Mann, [der] hier wohnt.=That is the man who lives here.|Die Frau, [die] dort steht, ist meine Chefin.=The woman standing there is my boss.
werden + ge- (Passiv)|something is done|werden … + past participle at the end|Das Haus [wird] gerade gebaut.=The house is being built.|Das Auto [wurde] repariert.=The car was repaired.
würde …|would|würde … + infinitive at the end|Ich [würde] gern mehr reisen.=I would like to travel more.|Was [würdest] du tun?=What would you do?
hätte / wäre|would have; would be|hätte for haben, wäre for sein|Wenn ich Zeit [hätte], käme ich mit.=If I had time, I would come along.|Das [wäre] toll.=That would be great.
obwohl …|although|obwohl … + verb at the end|[Obwohl] es kalt ist, trägt er keine Jacke.=Although it is cold, he isn't wearing a jacket.|Sie kam, [obwohl] sie müde war.=She came although she was tired.
als … (Vergangenheit)|when, for something that happened once|als … + verb at the end|[Als] ich klein war, hatten wir einen Hund.=When I was little, we had a dog.|Es regnete, [als] wir ankamen.=It was raining when we arrived.
des / der (Genitiv)|of the|des + masculine or neuter noun + s; der + feminine or plural|Das ist das Auto [des] Lehrers.=That is the teacher's car.|Am Ende [des] Jahres ziehen wir um.=We are moving at the end of the year.
je …, desto …|the more …, the more …|je + comparative … verb, desto + comparative + verb|[Je] mehr ich übe, desto besser werde ich.=The more I practise, the better I get.|Je älter er wird, [desto] ruhiger ist er.=The older he gets, the calmer he is.`,
});
