// Russian grammar from A1 to B1. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
Это …|this is; these are|Это + noun. There is no word for am, is or are|[Это] моя сестра.=This is my sister.|[Это] новые книги.=These are new books.
новый / новая / новое (род)|every noun is masculine, feminine or neuter, and adjectives follow it|mostly: a consonant is masculine, -а and -я feminine, -о and -е neuter|Это [новый] стол.=This is a new table.|Это [новая] лампа.=This is a new lamp.
мой / моя / моё / мои|my; it follows the noun|мой + masculine, моя + feminine, моё + neuter, мои + plural; твой (your) works the same|Это [мой] брат.=This is my brother.|Где [моя] сумка?=Where is my bag?
-ы, -и, -а (множественное число)|the plural of nouns|-ы or -и for masculine and feminine, -а or -я for neuter|Здесь большие [окна].=There are big windows here.|Я люблю эти [песни].=I love these songs.
-ю, -ешь, -ет (читать)|the present, for verbs like читать|я -ю, ты -ешь, он -ет, мы -ем, вы -ете, они -ют|Я [читаю] газету.=I am reading a newspaper.|Они [читают] дома.=They are reading at home.
-ю, -ишь, -ит (говорить)|the present, for verbs like говорить|я -ю, ты -ишь, он -ит, мы -им, вы -ите, они -ят|Ты [говоришь] по-русски?=Do you speak Russian?|Она [говорит] быстро.=She speaks fast.
не …|not|right before the word it is about|Я [не] понимаю.=I don't understand.|Сегодня [не] холодно.=It isn't cold today.
кто / что / где …?|who; what; where|question word + the rest of the sentence. For a yes or no question only the voice rises|[Где] ты живёшь?=Where do you live?|[Что] это?=What is this?
есть / нет|there is; there is no|есть + noun; нет + genitive|Здесь [есть] магазин?=Is there a shop here?|Сегодня [нет] дождя.=There is no rain today.
у меня есть …|I have|у + person in the genitive + есть: у меня, у тебя, у него, у неё, у нас, у вас, у них|[У меня есть] брат.=I have a brother.|[У неё есть] собака.=She has a dog.
в / на … (где?)|in; at; on, for where something is|в or на + prepositional, which often ends in -е|Мы живём в [Москве].=We live in Moscow.|Книга лежит на [столе].=The book is on the table.
в / на … (куда?)|to, for where something goes|в or на + accusative|Я иду в [школу].=I am going to school.|Они едут на [работу].=They are going to work.
-у, -ю (винительный падеж)|the accusative, for the object|-а becomes -у and -я becomes -ю. Masculine people and animals get -а or -я; other nouns don't change|Я пью [воду].=I am drinking water.|Она видит [брата].=She sees her brother.
хотеть …|to want|хочу, хочешь, хочет, хотим, хотите, хотят + infinitive or noun|Я [хочу] есть.=I want to eat.|Мы [хотим] отдохнуть.=We want to rest.
мочь …|can; to be able to|могу, можешь, может, можем, можете, могут + infinitive|Ты [можешь] мне помочь?=Can you help me?|Он не [может] прийти.=He can't come.`,
  2: `
-л, -ла, -ло, -ли (прошедшее время)|the past. It shows who did it by he, she, it or they|infinitive without -ть + -л, -ла, -ло or -ли|Он [читал] книгу.=He was reading a book.|Вчера мы [были] дома.=We were at home yesterday.
буду + -ть (будущее время)|the future, for something that will be going on|буду, будешь, будет, будем, будете, будут + infinitive|Завтра я [буду] работать.=I will be working tomorrow.|Мы [будем] читать эту книгу.=We will be reading this book.
делать / сделать (вид)|two verbs for the same action: going on, or finished|imperfective (делать) for what goes on or repeats, perfective (сделать) for one finished action|Я долго [делала] уроки.=I was doing my homework for a long time.|Я уже [сделала] уроки.=I have already done my homework.
напишу, приду|the future, for something that will be finished|a perfective verb with the endings of the present|Я [напишу] тебе завтра.=I will write to you tomorrow.|Она скоро [придёт].=She will come soon.
много + родительный падеж|the genitive, after many, no and of|masculine and neuter -а or -я, feminine -ы or -и; the plural often has -ов, -ей or no ending|У нас много [друзей].=We have many friends.|Я хочу стакан [воды].=I want a glass of water.
два / пять … (числа)|counting things|1 + singular; 2, 3 and 4 + genitive singular; 5 and more + genitive plural|У меня две [сестры].=I have two sisters.|Это стоит сто [рублей].=It costs a hundred roubles.
из, от, до, без, для, после|the genitive always follows these|from, from, to, without, for, after + genitive|Это подарок для [сестры].=This is a present for my sister.|Мы приехали из [Москвы].=We have come from Moscow.
-у, -ю, -е (дательный падеж)|the dative: to or for someone|masculine -у or -ю, feminine -е; мне, тебе, ему, ей, нам, вам, им|Дай [мне] воду, пожалуйста.=Give me the water, please.|Я позвоню [брату].=I will phone my brother.
мне нравится …|I like|person in the dative + нравится, or нравятся for several things|Мне [нравится] этот город.=I like this city.|Ей [нравятся] цветы.=She likes flowers.
мне холодно / нужно …|how someone feels, or what they need|person in the dative + холодно, интересно, нужно …|[Мне] холодно.=I am cold.|[Ему] нужно отдохнуть.=He needs to rest.
должен / должна …|must; should|должен (he), должна (she), должны (they) + infinitive|Ты [должен] отдохнуть.=You should rest.|Она [должна] работать завтра.=She has to work tomorrow.
можно / нельзя …|may; may not|можно or нельзя + infinitive|Здесь [можно] сесть?=May I sit here?|Здесь [нельзя] курить.=You may not smoke here.
с + -ом, -ой (творительный падеж)|with someone or something|с + instrumental: masculine and neuter -ом or -ем, feminine -ой or -ей|Я пью чай с [молоком].=I drink tea with milk.|Она говорит с [подругой].=She is talking to her friend.
ручкой, ножом|by means of something|instrumental, without с|Я пишу [ручкой].=I write with a pen.|Он режет хлеб [ножом].=He is cutting bread with a knife.
на автобусе|by bus, by car and so on|на + prepositional|Мы едем на [автобусе].=We are going by bus.|Она любит ездить на [велосипеде].=She likes riding a bicycle.
идти / ходить|to go on foot: now, or often|идти for one way, at this moment; ходить for often, or there and back|Я [иду] в магазин.=I am going to the shop.|Дети [ходят] в школу.=The children go to school.
ехать / ездить|to go by vehicle: now, or often|ехать for one way, at this moment; ездить for often, or there and back|Мы [едем] в Москву.=We are going to Moscow.|Он [ездит] на работу на машине.=He goes to work by car.
читай / читайте|telling someone to do something|-й or -и to one person; -йте or -ите to several, or politely|[Читайте] внимательно.=Read carefully.|[Скажи] мне правду.=Tell me the truth.
-ее / самый …|more; the most|adjective stem + -ее or -е; самый + adjective for the most; чем for than|Москва [больше], чем Казань.=Moscow is bigger than Kazan.|Это [самая] интересная книга.=This is the most interesting book.
в три часа|at what time|в + number + часа after 2, 3 and 4, часов after 5 and more|Встреча в три [часа].=The meeting is at three o'clock.|Поезд приходит в одиннадцать [часов].=The train arrives at eleven o'clock.
-ся / -сь|oneself; also part of many verbs|-ся at the end of the verb, -сь after a vowel|Я [умываюсь] холодной водой.=I wash with cold water.|Дети [смеются].=The children are laughing.
свой / своя / своё / свои|one's own: my, your, his, her, their|with the endings of мой, when it belongs to the person who does the action|Он любит [свою] работу.=He loves his job.|Они продали [свой] дом.=They sold their house.
потому что / поэтому …|because; that's why|потому что + reason; reason, поэтому + result|Я не приду, [потому что] болею.=I won't come because I am ill.|Было холодно, [поэтому] мы остались дома.=It was cold, so we stayed at home.
что …|that|comma + что + sentence|Я думаю, [что] он дома.=I think that he is at home.|Она сказала, [что] придёт.=She said that she would come.
не …, а …|not …, but …|не + the wrong one, а + the right one|Это не чай, [а] кофе.=This isn't tea but coffee.|Он не врач, [а] учитель.=He isn't a doctor but a teacher.
никто / никогда не …|nobody; never. The verb gets не as well|никто, ничего, никогда or нигде + не + verb|[Никто] не знает.=Nobody knows.|Я [никогда] не был в Москве.=I have never been to Moscow.`,
  3: `
который / которая / которое|who; which; that|comma + который, which follows the noun and takes the case it needs|Это человек, [который] мне помог.=This is the person who helped me.|Книга, [которую] я читаю, очень интересная.=The book I am reading is very interesting.
чтобы …|in order to; so that|чтобы + infinitive; чтобы + past tense when someone else does it|Я учусь, [чтобы] сдать экзамен.=I am studying to pass the exam.|Он хочет, [чтобы] мы пришли.=He wants us to come.
если …|if, for something that may happen|если + present or future|[Если] будет дождь, мы останемся дома.=If it rains, we will stay at home.|Позвони, [если] будет время.=Call if you have time.
если бы …, … бы|if, for something that isn't so|если бы + past tense, and бы + past tense|[Если бы] у меня было время, я пришёл бы.=If I had time, I would come.|[Если бы] ты сказала, я помог бы.=If you had told me, I would have helped.
бы|would|past tense + бы|Я хотела [бы] чаю.=I would like some tea.|Что [бы] ты сделал?=What would you do?
хотя …|although|хотя + sentence|[Хотя] было поздно, мы не спали.=Although it was late, we were not asleep.|Он пришёл, [хотя] был болен.=He came although he was ill.
когда / пока …|when; while, until|когда for when; пока for while; пока не for until|[Когда] я был маленьким, мы жили в деревне.=When I was little, we lived in a village.|Подожди, [пока] я не закончу.=Wait until I finish.
ли|whether|the word in question + ли + the rest|Я не знаю, придёт [ли] он.=I don't know whether he will come.|Спроси, есть [ли] у них хлеб.=Ask whether they have bread.
кто-то / кто-нибудь|someone; anyone|-то for a certain one that isn't named, -нибудь for any one at all; the same with что, где, когда|[Кто-то] звонил.=Someone called.|[Кто-нибудь] звонил?=Did anyone call?
благодаря / из-за …|thanks to; because of|благодаря + dative for something good; из-за + genitive for something bad|[Благодаря] тебе я всё понял.=Thanks to you I understood everything.|[Из-за] дождя мы не пошли в парк.=Because of the rain we didn't go to the park.
прийти, выйти, перейти (приставки)|a prefix gives a verb of moving its direction|при- to here, у- away, вы- out, в- in, пере- across, под- up to|Он [вышел] из дома в восемь.=He left home at eight.|Мы [перешли] улицу.=We crossed the street.
говорят, сказали|they say; people do it|the они form without они, when it doesn't matter who|Здесь [говорят] по-английски.=English is spoken here.|Мне [сказали], что магазин закрыт.=I was told that the shop is closed.
закрыт, написано|it has been done|verb stem + -н or -т, with -а, -о or -ы to follow the noun|Магазин [закрыт].=The shop is closed.|Письмо уже [написано].=The letter has already been written.
-нный / -тый|done; a verb used like an adjective|verb stem + -нный or -тый, with the endings of an adjective|Это письмо, [написанное] от руки.=This is a letter written by hand.|На столе лежит [открытая] книга.=There is an open book on the table.
-щий / -вший|who is doing; who did. Common in writing|present: the они form without -т + -щий; past: stem + -вший|Я знаю мужчину, [стоящего] у окна.=I know the man standing by the window.|Студенты, [сдавшие] экзамен, уехали домой.=The students who passed the exam went home.
читая / прочитав|while doing; after having done|imperfective: the они form without -ют or -ят + -я; perfective: past stem + -в|[Читая] письмо, она улыбалась.=She smiled while reading the letter.|[Прочитав] письмо, она заплакала.=Having read the letter, she burst into tears.
-ние / -ение|a noun made from a verb: smoking, reading|verb stem + -ние or -ение|[Курение] здесь запрещено.=Smoking is forbidden here.|[Чтение] помогает учить слова.=Reading helps you learn words.
пусть …|let; may|пусть + present or future|[Пусть] он придёт завтра.=Let him come tomorrow.|[Пусть] всё будет хорошо.=May everything be well.
друг друга|each other|друг друга, друг другу, друг с другом|Они любят друг [друга].=They love each other.|Мы помогаем друг [другу].=We help each other.
чем …, тем …|the more …, the more …|чем + comparative, тем + comparative|[Чем] больше я читаю, тем лучше понимаю.=The more I read, the better I understand.|Чем раньше, [тем] лучше.=The sooner, the better.`,
});
