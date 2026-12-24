// Ukrainian grammar from A1 to B1. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
Це …|this is; these are|Це + noun. There is no word for am, is or are|[Це] моя сестра.=This is my sister.|[Це] нові книжки.=These are new books.
новий / нова / нове (рід)|every noun is masculine, feminine or neuter, and adjectives follow it|mostly: a consonant is masculine, -а and -я feminine, -о and -е neuter|Це [новий] стіл.=This is a new table.|Це [нова] лампа.=This is a new lamp.
мій / моя / моє / мої|my; it follows the noun|мій + masculine, моя + feminine, моє + neuter, мої + plural; твій (your) works the same|Це [мій] брат.=This is my brother.|Де [моя] сумка?=Where is my bag?
-и, -і, -а (множина)|the plural of nouns|-и or -і for masculine and feminine, -а or -я for neuter|Тут великі [вікна].=There are big windows here.|Я люблю ці [пісні].=I love these songs.
-ю, -єш, -є (читати)|the present, for verbs like читати|я -ю, ти -єш, він -є, ми -ємо, ви -єте, вони -ють|Я [читаю] газету.=I am reading a newspaper.|Вони [читають] вдома.=They are reading at home.
-ю, -иш, -ить (говорити)|the present, for verbs like говорити|я -ю, ти -иш, він -ить, ми -имо, ви -ите, вони -ять|Ти [говориш] українською?=Do you speak Ukrainian?|Вона [говорить] швидко.=She speaks fast.
не …|not|right before the word it is about|Я [не] розумію.=I don't understand.|Сьогодні [не] холодно.=It isn't cold today.
Чи …?|a yes or no question|чи + statement. When speaking, чи is often left out|[Чи] ви говорите англійською?=Do you speak English?|[Чи] це твій телефон?=Is this your phone?
є / немає|there is; there is no|є + noun; немає + genitive|Тут [є] магазин?=Is there a shop here?|Сьогодні [немає] дощу.=There is no rain today.
у мене є …|I have|у + person in the genitive + є: у мене, у тебе, у нього, у неї, у нас, у вас, у них|[У мене є] брат.=I have a brother.|[У неї є] собака.=She has a dog.
в / на … (де?)|in; at; on, for where something is|в or на + locative, which often ends in -і|Ми живемо в [Києві].=We live in Kyiv.|Книжка лежить на [столі].=The book is on the table.
в / на … (куди?)|to, for where something goes|в or на + accusative|Я йду в [школу].=I am going to school.|Вони їдуть на [роботу].=They are going to work.
-у, -ю (знахідний відмінок)|the accusative, for the object|-а becomes -у and -я becomes -ю. Masculine people and animals get -а or -я; other nouns don't change|Я п'ю [каву].=I am drinking coffee.|Вона бачить [брата].=She sees her brother.
хотіти …|to want|хочу, хочеш, хоче, хочемо, хочете, хочуть + infinitive or noun|Я [хочу] їсти.=I want to eat.|Ми [хочемо] відпочити.=We want to rest.
могти …|can; to be able to|можу, можеш, може, можемо, можете, можуть + infinitive|Ти [можеш] мені допомогти?=Can you help me?|Він не [може] прийти.=He can't come.
у / в, і / й|the same word, changed so that it is easy to say|у and і between consonants; в and й between vowels|Брат [у] школі.=My brother is at school.|Оля [й] Іван тут.=Olia and Ivan are here.`,
  2: `
-в, -ла, -ло, -ли (минулий час)|the past. It shows who did it by he, she, it or they|infinitive without -ти + -в, -ла, -ло or -ли|Він [читав] книжку.=He was reading a book.|Вчора ми [були] вдома.=We were at home yesterday.
буду + -ти / -тиму|the future, for something that will be going on|буду, будеш, буде, будемо, будете, будуть + infinitive; or infinitive + -му, -меш, -ме, -мемо, -мете, -муть|Завтра я [буду] працювати.=I will be working tomorrow.|Ми [читатимемо] цю книжку.=We will be reading this book.
робити / зробити (вид)|two verbs for the same action: going on, or finished|imperfective (робити) for what goes on or repeats, perfective (зробити) for one finished action|Я довго [робила] уроки.=I was doing my homework for a long time.|Я вже [зробила] уроки.=I have already done my homework.
напишу, прийду|the future, for something that will be finished|a perfective verb with the endings of the present|Я [напишу] тобі завтра.=I will write to you tomorrow.|Вона скоро [прийде].=She will come soon.
багато + родовий відмінок|the genitive, after many, no and of|masculine -а or -у, feminine -и or -і; the plural often has -ів or no ending|У нас багато [друзів].=We have many friends.|Я хочу склянку [води].=I want a glass of water.
два / п'ять … (числівники)|counting things|1 + singular; 2, 3 and 4 + plural; 5 and more + genitive plural|У мене дві [сестри].=I have two sisters.|Це коштує сто [гривень].=It costs a hundred hryvnias.
з, від, до, без, для, після|the genitive always follows these|from, from, to, without, for, after + genitive|Це подарунок для [сестри].=This is a present for my sister.|Ми приїхали з [Одеси].=We have come from Odesa.
-ові, -у, -і (давальний відмінок)|the dative: to or for someone|masculine -ові, -еві or -у, feminine -і; мені, тобі, йому, їй, нам, вам, їм|Дай [мені] воду, будь ласка.=Give me the water, please.|Я подзвоню [братові].=I will phone my brother.
мені подобається …|I like|person in the dative + подобається, or подобаються for several things|Мені [подобається] це місто.=I like this city.|Їй [подобаються] квіти.=She likes flowers.
мені холодно / треба …|how someone feels, or what they need|person in the dative + холодно, цікаво, треба …|[Мені] холодно.=I am cold.|[Йому] треба відпочити.=He needs to rest.
повинен / мушу …|must; should|повинен (he), повинна (she), повинні (they) + infinitive; or мушу, мусиш, мусить|Ти [повинен] відпочити.=You should rest.|Я [мушу] йти.=I must go.
з + -ом, -ою (орудний відмінок)|with someone or something|з + instrumental: masculine and neuter -ом or -ем, feminine -ою or -ею|Я п'ю чай з [молоком].=I drink tea with milk.|Вона говорить з [подругою].=She is talking to her friend.
ручкою, автобусом|by means of something|instrumental, without з|Я пишу [ручкою].=I write with a pen.|Ми їдемо [автобусом].=We are going by bus.
йти / ходити|to go on foot: now, or often|йти for one way, at this moment; ходити for often, or there and back|Я [йду] в магазин.=I am going to the shop.|Діти [ходять] до школи.=The children go to school.
їхати / їздити|to go by vehicle: now, or often|їхати for one way, at this moment; їздити for often, or there and back|Ми [їдемо] до Львова.=We are going to Lviv.|Він [їздить] на роботу автобусом.=He goes to work by bus.
читай / читайте|telling someone to do something|-й or -и to one person; -йте or -іть to several, or politely|[Читайте] уважно.=Read carefully.|[Скажи] мені правду.=Tell me the truth.
-іший / най-|more; the most|adjective + -іший or -ший; най- in front for the most; за + accusative for than|Київ [більший] за Львів.=Kyiv is bigger than Lviv.|Це [найкраща] книжка.=This is the best book.
о третій годині|at what time|о + number with the ending -ій; об before a vowel|Зустріч о [третій] годині.=The meeting is at three o'clock.|Поїзд прибуває об [одинадцятій].=The train arrives at eleven.
друже!, Олено! (кличний відмінок)|the vocative, for calling someone|masculine -е or -у, feminine -о or -е|[Друже], як справи?=How are things, my friend?|Доброго ранку, [Олено]!=Good morning, Olena!
-ся / -сь|oneself; also part of many verbs|added after the ending of the verb|Я [вмиваюся] холодною водою.=I wash with cold water.|Діти [сміються].=The children are laughing.
тому що / бо …|because|тому що or бо + sentence, after a comma|Я не прийду, [тому що] хворію.=I won't come because I am ill.|Візьми парасольку, [бо] йде дощ.=Take an umbrella, because it is raining.
що …|that|comma + що + sentence|Я думаю, [що] він удома.=I think that he is at home.|Вона сказала, [що] прийде.=She said that she would come.
ніхто / ніколи не …|nobody; never. The verb gets не as well|ніхто, ніщо, ніколи or ніде + не + verb|[Ніхто] не знає.=Nobody knows.|Я [ніколи] не був в Одесі.=I have never been to Odesa.`,
  3: `
який / яка / яке / які|who; which; that|comma + який, which follows the noun and takes the case it needs|Це людина, [яка] мені допомогла.=This is the person who helped me.|Фільм, [який] ми дивилися, був цікавий.=The film we watched was interesting.
щоб …|in order to; so that|щоб + infinitive; щоб + past tense when someone else does it|Я вчуся, [щоб] скласти іспит.=I am studying to pass the exam.|Він хоче, [щоб] ми прийшли.=He wants us to come.
якщо …|if, for something that may happen|якщо + present or future|[Якщо] буде дощ, ми залишимося вдома.=If it rains, we will stay at home.|Подзвони, [якщо] матимеш час.=Call if you have time.
якби …, … би|if, for something that isn't so|якби + past tense, and би or б + past tense|[Якби] я мав час, я прийшов би.=If I had time, I would come.|[Якби] ти сказала, я допоміг би.=If you had told me, I would have helped.
би / б|would|past tense + би; б after a vowel|Я хотіла [б] чаю.=I would like some tea.|Що ти зробив [би]?=What would you do?
хоча …|although|хоча or хоч + sentence|[Хоча] було пізно, ми не спали.=Although it was late, we were not asleep.|Він прийшов, [хоча] був хворий.=He came although he was ill.
коли / поки …|when; while, until|коли for when; поки for while or until|[Коли] я був малий, ми жили в селі.=When I was little, we lived in a village.|Почекай, [поки] я закінчу.=Wait until I finish.
завдяки / через …|thanks to; because of|завдяки + dative for something good; через + accusative for a cause|[Завдяки] тобі я все зрозумів.=Thanks to you I understood everything.|[Через] дощ ми не пішли в парк.=Because of the rain we didn't go to the park.
прийти, вийти, перейти (префікси)|a prefix gives a verb of moving its direction|при- to here, ви- out, за- in or by the way, пере- across, під- up to, від- away|Він [вийшов] з дому о восьмій.=He left home at eight.|Ми [перейшли] вулицю.=We crossed the street.
-но / -то|it has been done, without saying by whom|verb stem + -но or -то. The object stays in the accusative|Роботу [зроблено].=The work has been done.|Магазин [зачинено].=The shop is closed.
-ний / -тий|done; a verb used like an adjective|verb stem + -ний or -тий, with the endings of an adjective|Це лист, [написаний] від руки.=This is a letter written by hand.|Двері [зачинені].=The door is closed.
читаючи / прочитавши|while doing; after having done|imperfective: the вони form without -ть + -чи; perfective: past stem + -вши|[Чекаючи] на автобус, я читав.=While waiting for the bus, I was reading.|[Прочитавши] листа, вона заплакала.=Having read the letter, she burst into tears.
-ння / -ття|a noun made from a verb: reading, smoking|verb stem + -ння or -ття|[Читання] допомагає вчити слова.=Reading helps you learn words.|[Куріння] тут заборонено.=Smoking is forbidden here.
нехай / хай …|let; may|нехай or хай + present or future|[Нехай] він прийде завтра.=Let him come tomorrow.|[Хай] щастить!=Good luck!
один одного|each other|один одного, один одному, один з одним|Вони люблять один [одного].=They love each other.|Ми допомагаємо один [одному].=We help each other.
чим …, тим … / що …, то …|the more …, the more …|чим + comparative, тим + comparative; or що …, то …|[Чим] більше я читаю, тим краще розумію.=The more I read, the better I understand.|[Що] далі, то цікавіше.=The further on, the more interesting.`,
});
