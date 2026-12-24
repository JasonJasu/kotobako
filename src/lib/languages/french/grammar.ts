// French grammar from A1 to B1. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
le / la / les|the; every noun is masculine or feminine|le + masculine, la + feminine, l' before a vowel, les + plural|[Le] train arrive.=The train is arriving.|J'aime [les] chats.=I like cats.
un / une / des|a; an; some|un + masculine, une + feminine, des + plural|J'ai [un] frère.=I have a brother.|C'est [une] bonne idée.=That's a good idea.
être …|to be|je suis, tu es, il est, nous sommes, vous êtes, ils sont|Je [suis] fatigué.=I am tired.|Nous [sommes] à la maison.=We are at home.
avoir …|to have; also for age, hunger and thirst|j'ai, tu as, il a, nous avons, vous avez, ils ont|Elle [a] deux enfants.=She has two children.|J'[ai] faim.=I am hungry.
-e, -es, -ons, -ez (parler)|the present, for verbs in -er|je -e, tu -es, il -e, nous -ons, vous -ez, ils -ent|Vous [parlez] anglais ?=Do you speak English?|Ils [habitent] à Lyon.=They live in Lyon.
ne … pas|not|ne + verb + pas; n' before a vowel. When speaking, ne is often left out|Je ne comprends [pas].=I don't understand.|Elle n'est [pas] là.=She isn't here.
petit / petite (accord)|adjectives follow the noun|+ -e for feminine, + -s for plural. Most come after the noun; petit, grand, bon and beau before it|Elle a une [petite] voiture.=She has a small car.|Les chaises sont [vertes].=The chairs are green.
mon / ma / mes|my; it follows the noun|mon + masculine, or before a vowel; ma + feminine, mes + plural; ton (your) and son (his, her) work the same|Voici [ma] sœur.=This is my sister.|Où sont [mes] clés ?=Where are my keys?
est-ce que …|makes a question|est-ce que + statement. When speaking, raising the voice is enough|[Est-ce que] tu viens ?=Are you coming?|Où [est-ce que] tu habites ?=Where do you live?
il y a …|there is; there are|il y a + noun; il n'y a pas de for there is no|[Il y a] un café ici.=There is a café here.|[Il y a] beaucoup de monde.=There are a lot of people.
à / au / aux|to; at; in|à + le becomes au, à + les becomes aux|Je vais [au] cinéma.=I am going to the cinema.|Elle travaille [à] Paris.=She works in Paris.
du / de la / de l'|some, for an amount that isn't counted|du + masculine, de la + feminine, de l' before a vowel; only de after pas|Je bois [du] café.=I am drinking coffee.|Tu veux [de la] soupe ?=Do you want some soup?
vouloir / pouvoir|to want; can|je veux, tu veux, il veut, nous voulons, vous voulez, ils veulent; je peux, tu peux, il peut, nous pouvons, vous pouvez, ils peuvent|Je [veux] dormir.=I want to sleep.|[Pouvez]-vous m'aider ?=Can you help me?
je voudrais …|I would like|je voudrais, nous voudrions + noun or infinitive|Je [voudrais] un café, s'il vous plaît.=I would like a coffee, please.|Nous [voudrions] payer.=We would like to pay.
aller + infinitif|going to do|je vais, tu vas, il va, nous allons, vous allez, ils vont + infinitive|Je [vais] partir.=I am going to leave.|Il [va] pleuvoir.=It is going to rain.
ce / cette / ces|this; that; these|ce + masculine, cet before a vowel, cette + feminine, ces + plural|[Cette] robe est belle.=This dress is beautiful.|Je connais [cet] homme.=I know this man.`,
  2: `
avoir + -é (passé composé)|what happened|j'ai, tu as, il a … + past participle: -é for -er, often -i or -u for others|J'ai [mangé] une pomme.=I ate an apple.|Nous avons [vu] un film.=We saw a film.
être + -é (passé composé)|what happened, for verbs of coming and going|je suis, tu es, il est … + past participle, which follows the person|Elle est [partie] hier.=She left yesterday.|Ils sont [arrivés] à midi.=They arrived at noon.
-ais, -ait (imparfait)|was doing; used to do|the nous form without -ons + -ais, -ais, -ait, -ions, -iez, -aient|Quand j'[étais] petit, j'avais un chien.=When I was little, I had a dog.|Avant, nous [habitions] à Nice.=We used to live in Nice.
-rai, -ras, -ra (futur)|will|infinitive + -ai, -as, -a, -ons, -ez, -ont|Je t'[appellerai] demain.=I will call you tomorrow.|Il [fera] beau demain.=The weather will be nice tomorrow.
le / la / les + verbe|him; her; it; them|before the verb; l' before a vowel|Ce livre ? Je [le] connais.=This book? I know it.|Je ne [les] vois pas.=I don't see them.
lui / leur|to him, to her; to them|before the verb|Je [lui] téléphone.=I am phoning her.|Tu [leur] as parlé ?=Did you talk to them?
y|there; about it|before the verb, for à + place or thing|J'[y] vais demain.=I am going there tomorrow.|Tu [y] penses ?=Are you thinking about it?
en|some; of it, of them|before the verb, for de + thing or an amount|Du pain ? J'[en] ai.=Bread? I have some.|Il [en] veut deux.=He wants two of them.
se lever (verbes pronominaux)|oneself; each other|je me, tu te, il se, nous nous, vous vous, ils se + verb|Je [me] lève à sept heures.=I get up at seven.|Ils [se] connaissent.=They know each other.
plus / moins … que|more; less than|plus or moins + adjective + que; meilleur for better|Lyon est [plus] petit que Paris.=Lyon is smaller than Paris.|Ce vin est [moins] cher que l'autre.=This wine is less expensive than the other one.
le plus …|the most|le, la or les + plus + adjective; le meilleur for the best|C'est la ville la [plus] belle de France.=It is the most beautiful city in France.|C'est le [meilleur] restaurant.=It is the best restaurant.
il faut …|must; it takes|il faut + infinitive or noun|Il [faut] partir.=We have to leave.|Il [faut] du temps.=It takes time.
depuis …|for; since, for what still goes on|present + depuis + time|J'habite ici [depuis] deux ans.=I have lived here for two years.|Elle dort [depuis] midi.=She has been sleeping since noon.
pendant / il y a + temps|for; ago|pendant + how long; il y a + time, with the past|J'ai dormi [pendant] dix heures.=I slept for ten hours.|Il est parti [il y a] une heure.=He left an hour ago.
ne … jamais / rien / plus|never; nothing; no longer|ne + verb + jamais, rien, plus or personne|Il ne boit [jamais] de vin.=He never drinks wine.|Je ne vois [rien].=I can't see anything.
parce que …|because|parce que + sentence; qu' before a vowel|Je reste ici [parce que] je suis malade.=I am staying here because I am ill.|Elle rit [parce qu']elle est contente.=She is laughing because she is happy.
qui / que (relatifs)|who; which; that|qui + verb; que + subject + verb|C'est l'homme [qui] habite ici.=That is the man who lives here.|Le film [que] j'ai vu était long.=The film I saw was long.
parle / parlez / parlons|telling someone to do something; let's|the tu form (without -s for verbs in -er), the vous form or the nous form, without the pronoun|[Attendez] un moment.=Wait a moment.|[Allons] au parc !=Let's go to the park!
pour + infinitif|in order to|pour + infinitive|Je travaille [pour] gagner de l'argent.=I work to earn money.|Il est venu [pour] nous aider.=He came to help us.
être en train de / venir de|to be doing right now; to have just done|être en train de + infinitive; venir de + infinitive|Je suis [en train de] lire.=I am reading at the moment.|Elle [vient de] partir.=She has just left.`,
  3: `
que + subjonctif|after a wish, a need or a feeling|il faut que, je veux que … + they form of the present without -ent + -e, -es, -e, -ions, -iez, -ent|Il faut que tu [viennes].=You have to come.|Je veux qu'il [soit] heureux.=I want him to be happy.
-rais, -rait (conditionnel)|would|stem of the future + -ais, -ais, -ait, -ions, -iez, -aient|J'[aimerais] voyager.=I would like to travel.|Que [ferais]-tu ?=What would you do?
si + présent|if, for something that may happen|si + present, then present or future; s' before il|[Si] tu veux, je t'aiderai.=If you want, I will help you.|[S']il pleut, nous resterons ici.=If it rains, we will stay here.
si + imparfait|if, for something that isn't so|si + imparfait, then conditionnel|Si j'[avais] le temps, je viendrais.=If I had time, I would come.|Si tu [étais] là, on irait au parc.=If you were here, we would go to the park.
avait + -é (plus-que-parfait)|had done|avais, avait … + past participle; étais, était … for verbs of coming and going|Il [avait] déjà mangé.=He had already eaten.|Elle [était] partie avant midi.=She had left before noon.
être + -é (passif)|something is done|être + past participle, which follows the noun; par for by whom|Ces lettres sont [écrites] par des enfants.=These letters are written by children.|Le pont a été [construit] en 1900.=The bridge was built in 1900.
dont|whose; of which, about which|noun + dont, in place of de|Voici le livre [dont] je parle.=Here is the book I am talking about.|C'est la femme [dont] le fils est médecin.=That is the woman whose son is a doctor.
où (relatif)|where; when|place or time + où|C'est la ville [où] je suis né.=This is the town where I was born.|Je me souviens du jour [où] il est arrivé.=I remember the day he arrived.
en + -ant (gérondif)|while doing; by doing|en + nous form without -ons + -ant|Il chante en [travaillant].=He sings while working.|On apprend en [lisant].=One learns by reading.
bien que / même si|although; even if|bien que + subjonctif; même si + ordinary verb|[Bien qu']il soit malade, il travaille.=Although he is ill, he is working.|J'irai [même si] tu restes.=I will go even if you stay.
pour que …|so that|pour que + subjonctif|Je parle lentement [pour que] tu comprennes.=I speak slowly so that you understand.|Il ferme la porte [pour que] le chien ne sorte pas.=He closes the door so that the dog doesn't get out.
celui / celle / ceux|the one; those|celui for masculine, celle for feminine, ceux and celles for plural; + de, qui, que, -ci or -là|Mon train est [celui] de dix heures.=My train is the ten o'clock one.|Ces photos sont [celles] que je préfère.=These photos are the ones I prefer.
lequel / laquelle|which one; which|in a question, or after a preposition; it follows the noun|[Laquelle] préfères-tu ?=Which one do you prefer?|C'est la chaise sur [laquelle] il est assis.=That is the chair he is sitting on.
il a dit que …|telling what someone said|after a past verb, présent becomes imparfait and futur becomes conditionnel|Il a dit qu'il [était] malade.=He said that he was ill.|Elle a dit qu'elle [viendrait].=She said that she would come.
avant de / après avoir|before doing; after having done|avant de + infinitive; après avoir or être + past participle|Elle se lave les mains [avant de] manger.=She washes her hands before eating.|[Après avoir] mangé, il est sorti.=After eating, he went out.
plus …, plus …|the more …, the more …|plus or moins + sentence, plus or moins + sentence|[Plus] je lis, plus je comprends.=The more I read, the more I understand.|[Moins] il dort, plus il est fatigué.=The less he sleeps, the more tired he is.`,
});
