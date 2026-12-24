// Chinese grammar for HSK 1 to 3. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
是|to be, between two nouns|shì: A + 是 + B. Adjectives don't take it|我[是]学生。=I am a student.|他不[是]老师。=He isn't a teacher.
很 + 形容词|links a noun and an adjective|hěn: noun + 很 + adjective. It often doesn't mean very|今天[很]热。=It is hot today.|这本书[很]有意思。=This book is interesting.
吗|makes a yes or no question|ma: statement + 吗|你是中国人[吗]？=Are you Chinese?|你喝茶[吗]？=Do you drink tea?
不|not|bù: 不 + verb or adjective|我[不]喝咖啡。=I don't drink coffee.|今天[不]冷。=It isn't cold today.
的|'s; of|de: owner + 的 + thing. Often left out for family|这是我[的]书。=This is my book.|老师[的]车很大。=The teacher's car is big.
有 / 没有|to have, there is; not to have, there is no|yǒu, méiyǒu: 有 takes 没, never 不|我[有]一个哥哥。=I have an older brother.|这里[没有]水。=There is no water here.
什么 / 谁 / 哪儿|what; who; where|shénme, shéi, nǎr: the question word stands where the answer would|你叫[什么]名字？=What is your name?|你去[哪儿]？=Where are you going?
个 / 本 / 杯 (量词)|a measure word between a number and a noun|gè for most things, běn for books, bēi for cups and glasses|我买了三[本]书。=I bought three books.|请给我一[杯]水。=Please give me a glass of water.
几 / 多少|how many; how much|jǐ for a small number, with a measure word; duōshao for any number|你有[几]个孩子？=How many children do you have?|这个[多少]钱？=How much is this?
在 + 地方|to be at; at, in|zài: 在 + place. Before the verb for where something is done|他[在]家。=He is at home.|我[在]北京工作。=I work in Beijing.
想 / 要|would like to; to want|xiǎng + verb; yào + verb or noun|我[想]喝水。=I would like to drink water.|我[要]一杯茶。=I want a cup of tea.
会 / 能|can|huì for something learned, néng for something possible, + verb|我[会]说汉语。=I can speak Chinese.|你[能]帮我吗？=Can you help me?
呢|and …?; what about …?|ne: noun + 呢|我很好，你[呢]？=I am fine, and you?|我的手机[呢]？=Where is my phone?
都 / 也|all, both; also|dōu, yě: right before the verb or adjective|我们[都]是学生。=We are all students.|我[也]去。=I am going too.
时间 + 动词|when comes before what|subject + time + verb, or time + subject + verb|我[明天]去上海。=I am going to Shanghai tomorrow.|他[七点]起床。=He gets up at seven.
这 / 那|this; that|zhè, nà + measure word + noun|[这]个苹果很好吃。=This apple is delicious.|[那]是谁？=Who is that?
太 … 了|too; so|tài … le: 太 + adjective + 了|[太]贵了！=That's too expensive!|今天[太]热了。=It is too hot today.`,
  2: `
动词 + 了|shows that an action is done|le: verb + 了|我买[了]一件衣服。=I bought a piece of clothing.|他喝[了]两杯咖啡。=He drank two cups of coffee.
句子 + 了|shows that something is new or has changed|le: at the end of the sentence|下雨[了]。=It has started to rain.|我会开车[了]。=I can drive now.
没 + 动词|didn't; haven't|méi: 没 or 没有 + verb, without 了|我[没]看见他。=I didn't see him.|他还[没]来。=He hasn't come yet.
过|have done before|guo: verb + 过|我去[过]中国。=I have been to China.|你吃[过]饺子吗？=Have you ever eaten dumplings?
在 / 正在 + 动词|to be doing right now|zài, zhèngzài + verb|他[在]看电视。=He is watching television.|我们[正在]吃饭。=We are eating.
比|than|bǐ: A + 比 + B + adjective, without 很|他[比]我高。=He is taller than me.|今天[比]昨天冷。=Today is colder than yesterday.
最|the most|zuì + adjective or verb|我[最]喜欢夏天。=I like summer best.|这个[最]便宜。=This one is the cheapest.
因为 … 所以 …|because; so|yīnwèi + reason, suǒyǐ + result. One of them can be left out|[因为]下雨，所以我没去。=I didn't go because it was raining.|他病了，[所以]没来。=He was ill, so he didn't come.
虽然 … 但是 …|although; but|suīrán + one side, dànshì + the other|[虽然]很贵，但是很好。=Although it is expensive, it is good.|我想去，[但是]没有时间。=I want to go, but I have no time.
动词 + 得|how something is done|de: verb + 得 + adjective|他说[得]很快。=He speaks fast.|你唱[得]真好！=You sing really well!
从 … 到 …|from … to …|cóng + start, dào + end|[从]这里到车站很近。=It is not far from here to the station.|我从八点工作[到]五点。=I work from eight to five.
可以|may; can|kěyǐ + verb|我[可以]坐这儿吗？=May I sit here?|这里不[可以]抽烟。=You may not smoke here.
别 / 不要|don't|bié, búyào + verb|[别]说话！=Don't talk!|[不要]忘了带伞。=Don't forget to take an umbrella.
要 … 了|about to|yào … le, or kuàiyào … le for very soon|火车[要]开了。=The train is about to leave.|[快要]下雨了。=It is going to rain soon.
是 … 的|when, where or how something happened|shì … de: 是 + time, place or way + verb + 的|我[是]昨天来的。=I came yesterday.|你[是]怎么来的？=How did you come?
离|away from, for distance|lí: A + 离 + B + 远 or 近|我家[离]学校很近。=My home is close to the school.|机场[离]这儿远吗？=Is the airport far from here?
给|to; for someone|gěi: 给 + person + verb|我[给]你打电话。=I will phone you.|妈妈[给]我做饭。=My mother cooks for me.
动词 + 一下|do something briefly; makes a request softer|yíxià: verb + 一下|请等[一下]。=Please wait a moment.|我看[一下]。=Let me have a look.
一边 … 一边 …|two things at the same time|yìbiān + verb, yìbiān + verb|他[一边]吃饭一边看书。=He reads while eating.|我一边走路[一边]听音乐。=I listen to music while walking.
吧|let's; probably, isn't it?|ba: sentence + 吧|我们走[吧]。=Let's go.|你是老师[吧]？=You are a teacher, aren't you?`,
  3: `
把|puts the thing first, then what is done with it|bǎ: 把 + thing + verb + result|请[把]门关上。=Please close the door.|我[把]作业做完了。=I have finished my homework.
被|something is done to someone or something|bèi: 被 (+ who does it) + verb + result|我的手机[被]偷了。=My phone was stolen.|蛋糕[被]弟弟吃了。=My little brother ate the cake.
完 / 见 / 好 (结果)|the result of an action|verb + 完 (finished), 见 (seen, heard) or 好 (done, ready); 没 for not|我吃[完]了。=I have finished eating.|你听[见]了吗？=Did you hear it?
听得懂 / 听不懂|able to; not able to|verb + 得 or 不 + result|我听[不]懂。=I don't understand what is said.|你看[得]见吗？=Can you see it?
动词 + 来 / 去|towards here; away from here|lái, qù: verb + 来 or 去|请进[来]。=Please come in.|他上楼[去]了。=He went upstairs.
着|a state that goes on|zhe: verb + 着|门开[着]。=The door is open.|她穿[着]红裙子。=She is wearing a red skirt.
如果 … 就 …|if …, then …|rúguǒ + condition, jiù + verb|[如果]下雨，我就不去。=If it rains, I won't go.|如果你有时间，[就]来吧。=If you have time, come.
一 … 就 …|as soon as|yī + verb, jiù + verb|他[一]到家就睡觉。=He goes to sleep as soon as he gets home.|我一看[就]明白了。=I understood as soon as I saw it.
越来越 / 越 … 越 …|more and more; the more …, the more …|yuè lái yuè + adjective; yuè + verb, yuè + adjective|天气[越来越]冷了。=It is getting colder and colder.|[越]多越好。=The more, the better.
除了 …|besides; except|chúle …: + 还 or 也 for besides, + 都 for except|[除了]英语，他还会说法语。=Besides English, he also speaks French.|[除了]他，大家都来了。=Everyone came except him.
不但 … 而且 …|not only …, but also …|búdàn + one thing, érqiě + another|她[不但]聪明，而且努力。=She is not only clever but also hard-working.|这个菜不但便宜，[而且]好吃。=This dish is not only cheap but also tasty.
才 / 就|only then, later than expected; already, earlier|cái, jiù: time + 才 or 就 + verb|他十点[才]起床。=He didn't get up until ten.|他六点[就]起床了。=He was already up at six.
跟 … 一样|the same as|gēn … yíyàng: A + 跟 + B + 一样 (+ adjective)|他[跟]我一样高。=He is as tall as I am.|这个跟那个[一样]。=This one is the same as that one.
为了|in order to; for|wèile + aim, then what is done|[为了]学汉语，他去了中国。=He went to China to learn Chinese.|[为了]健康，我每天跑步。=I run every day for my health.
先 … 然后 …|first …, then …|xiān + verb, ránhòu + verb|我们[先]吃饭，然后看电影。=We will eat first and then watch a film.|先洗手，[然后]吃饭。=First wash your hands, then eat.
让 / 叫|to let; to make, to tell someone to|ràng, jiào: 让 or 叫 + person + verb|妈妈不[让]我喝咖啡。=My mother doesn't let me drink coffee.|老师[叫]我们看书。=The teacher told us to read.
还是 / 或者|or|háishi in a question, huòzhě in a statement|你喝茶[还是]喝咖啡？=Do you drink tea or coffee?|周末我看书[或者]看电影。=At the weekend I read or watch a film.
多久 / 多长|how long|duō + adjective; duō jiǔ for time, duō cháng for length or time|你学了[多久]？=How long have you been learning?|这条河有[多长]？=How long is this river?
连 … 都 / 也 …|even|lián + noun + dōu or yě + verb|[连]孩子都知道。=Even children know that.|他连水[也]没喝。=He didn't even drink water.
只要 … 就 …|as long as|zhǐyào + condition, jiù + result|[只要]努力就能学会。=As long as you work hard, you can learn it.|只要你喜欢[就]好。=As long as you like it, it is fine.`,
});
