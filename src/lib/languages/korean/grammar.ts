// Korean grammar for TOPIK levels 1 to 3. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
-이에요 / 예요|to be: is, am, are|이에요 after a consonant, 예요 after a vowel; 이다 in the dictionary|저는 학생[이에요].=I am a student.|저 사람은 제 친구[예요].=That person is my friend.
-은 / 는|marks the topic: as for|은 after a consonant, 는 after a vowel|저[는] 의사예요.=I am a doctor.|오늘[은] 바빠요.=I am busy today.
-이 / 가|marks the subject|이 after a consonant, 가 after a vowel|비[가] 와요.=It is raining.|이름[이] 뭐예요?=What is your name?
-을 / 를|marks the object|을 after a consonant, 를 after a vowel|빵[을] 먹어요.=I am eating bread.|커피[를] 마셔요.=I am drinking coffee.
-아요 / 어요 / 해요|the present, polite|stem + 아요 after ㅏ or ㅗ, otherwise 어요; 하다 becomes 해요|학교에 [가요].=I am going to school.|한국어를 [공부해요].=I am studying Korean.
-습니다 / ㅂ니다|the present, formal|stem + 습니다 after a consonant, ㅂ니다 after a vowel; 습니까 for a question|저는 병원에서 [일합니다].=I work at a hospital.|음식이 [맛있습니다].=The food is delicious.
안 … / -지 않다|not|안 + verb; or stem + 지 않아요|저는 고기를 [안] 먹어요.=I don't eat meat.|오늘은 춥[지 않아요].=It isn't cold today.
-에 (장소, 시간)|to a place; at a time|place or time + 에|집[에] 가요.=I am going home.|일곱 시[에] 일어나요.=I get up at seven.
-에서|at, in, for where something is done; from a place|place + 에서|도서관[에서] 공부해요.=I study at the library.|미국[에서] 왔어요.=I came from America.
있어요 / 없어요|there is, to have; there isn't, not to have|noun + 이 or 가 + 있어요 or 없어요|시간이 [있어요]?=Do you have time?|돈이 [없어요].=I have no money.
-았어요 / 었어요 / 했어요|the past|stem + 았어요 after ㅏ or ㅗ, otherwise 었어요; 하다 becomes 했어요|어제 영화를 [봤어요].=I saw a film yesterday.|점심을 [먹었어요]?=Did you have lunch?
-고 싶다|to want to do|stem + 고 싶어요|물을 마시[고 싶어요].=I want to drink water.|한국에 가[고 싶어요].=I want to go to Korea.
-(으)세요|please do; a polite request|stem + 세요 after a vowel, 으세요 after a consonant|여기 앉[으세요].=Please sit here.|잠깐만 기다리[세요].=Please wait a moment.
-도|also; too|noun + 도, in place of 은, 이 or 을|저[도] 가요.=I am going too.|커피[도] 주세요.=Coffee too, please.
-하고 / 와 / 과|and; with|하고 after any noun; 와 after a vowel, 과 after a consonant|빵[하고] 우유를 샀어요.=I bought bread and milk.|친구[와] 같이 갔어요.=I went with a friend.
이 / 그 / 저|this; that; that over there|이, 그 or 저 + noun|[이] 책은 재미있어요.=This book is interesting.|[저] 사람은 누구예요?=Who is that person?
한, 두 / 일, 이, 삼 (숫자)|two sets of numbers|하나, 둘 (한, 두 before a noun) for things, people and hours; 일, 이 for dates, money and minutes|사과 [두] 개 주세요.=Two apples, please.|제 생일은 [삼]월이에요.=My birthday is in March.`,
  2: `
-(으)ㄹ 거예요|will; going to|stem + ㄹ 거예요 after a vowel, 을 거예요 after a consonant|내일 비가 [올 거예요].=It will rain tomorrow.|주말에 [쉴 거예요].=I am going to rest at the weekend.
-(으)ㄹ 수 있다 / 없다|can; can't|stem + ㄹ 수 있어요 after a vowel, 을 수 있어요 after a consonant|저는 수영할 [수 있어요].=I can swim.|오늘은 갈 [수 없어요].=I can't go today.
못 …|can't; not able to|못 + verb|어제 잠을 [못] 잤어요.=I couldn't sleep last night.|저는 매운 음식을 [못] 먹어요.=I can't eat spicy food.
-아야 / 어야 하다|must; have to|stem + 아야 or 어야 + 해요; 하다 becomes 해야 해요|지금 [가야 해요].=I have to go now.|약을 [먹어야 해요].=You have to take medicine.
-고|and; and then|stem + 고 + the next part|밥을 먹[고] 커피를 마셔요.=I eat and then drink coffee.|이 방은 넓[고] 밝아요.=This room is spacious and bright.
-지만|but|stem + 지만|비싸[지만] 좋아요.=It is expensive but good.|한국어는 어렵[지만] 재미있어요.=Korean is difficult but fun.
-아서 / 어서|because; and so|stem + 아서 or 어서; 하다 becomes 해서|[아파서] 집에 있었어요.=I was ill, so I stayed at home.|[늦어서] 미안해요.=I am sorry for being late.
-(으)니까|because, as a reason to do something|stem + 니까 after a vowel, 으니까 after a consonant|비가 [오니까] 우산을 가져가세요.=It is raining, so take an umbrella.|시간이 [없으니까] 빨리 가세요.=There is no time, so go quickly.
-(으)면|if; when|stem + 면 after a vowel, 으면 after a consonant|시간이 [있으면] 같이 가요.=If you have time, let's go together.|봄이 [오면] 따뜻해요.=When spring comes, it is warm.
-(으)러 가다|to go somewhere to do something|stem + 러 or 으러 + 가요 or 와요|점심을 먹[으러] 가요.=I am going to have lunch.|친구를 만나[러] 왔어요.=I came to meet a friend.
-고 있다|to be doing right now|stem + 고 있어요|지금 책을 읽[고 있어요].=I am reading a book now.|아기가 자[고 있어요].=The baby is sleeping.
-(으)ㄹ까요?|shall we; I wonder|stem + ㄹ까요 after a vowel, 을까요 after a consonant|같이 [갈까요]?=Shall we go together?|무엇을 [먹을까요]?=What shall we eat?
-자 / -(으)ㅂ시다|let's|stem + 자 to friends; ㅂ시다 or 읍시다 when formal|빨리 가[자].=Let's go quickly.|이제 [시작합시다].=Let's begin now.
-(으)ㄴ / 는 + 명사|words that describe a noun|adjective + ㄴ or 은; verb + 는 for now, ㄴ or 은 for the past|[예쁜] 꽃을 샀어요.=I bought pretty flowers.|제가 [읽는] 책이에요.=It is the book I am reading.
-보다|than|noun + 보다 (+ 더) + adjective|기차가 버스[보다] 빨라요.=The train is faster than the bus.|오늘은 어제[보다] 추워요.=Today is colder than yesterday.
-(으)로|by means of; towards|로 after a vowel or ㄹ, 으로 after other consonants|저는 버스[로] 가요.=I go by bus.|오른쪽[으로] 가세요.=Go to the right.
-부터 -까지|from … to …|time + 부터, time or place + 까지; 에서 for from a place|아홉 시[부터] 여섯 시까지 일해요.=I work from nine to six.|서울에서 부산[까지] 가요.=I am going from Seoul to Busan.
-아 / 어 주다|to do something for someone|stem + 아 or 어 + 주세요 or 줬어요|문을 열어 [주세요].=Please open the door.|친구가 사진을 찍어 [줬어요].=A friend took a photo for me.
-아도 / 어도 되다|may; it is all right to|stem + 아도 or 어도 + 돼요|여기 [앉아도 돼요]?=May I sit here?|사진을 [찍어도 돼요].=You may take photos.
-(으)면 안 되다|must not|stem + 면 or 으면 + 안 돼요|여기서 담배를 [피우면 안 돼요].=You must not smoke here.|내일 [늦으면 안 돼요].=You must not be late tomorrow.
-(으)시-|shows respect for the person who does it|stem + 세요 or 으세요, past 셨어요. Some verbs have a word of their own: 주무시다 for 자다|선생님이 [오셨어요].=The teacher has come.|할머니가 [주무세요].=Grandmother is sleeping.`,
  3: `
-(으)ㄴ 적이 있다 / 없다|have done before; have never done|stem + ㄴ or 은 + 적이 있어요 or 없어요|저는 김치를 [먹은 적이 있어요].=I have eaten kimchi before.|그 영화를 [본 적이 없어요].=I have never seen that film.
-아 / 어 보다|to try doing|stem + 아 or 어 + 봐요, 보세요|이 옷을 입어 [보세요].=Try these clothes on.|이 책을 읽어 [보세요].=Try reading this book.
-(으)려고|in order to; intending to|stem + 려고 after a vowel, 으려고 after a consonant|한국어를 [배우려고] 왔어요.=I came to learn Korean.|빵을 [만들려고] 우유를 샀어요.=I bought milk to make bread.
-기 때문에|because|stem + 기 때문에; noun + 때문에|비가 오[기 때문에] 못 가요.=I can't go because it is raining.|일 [때문에] 바빠요.=I am busy because of work.
-는데 / -(으)ㄴ데|sets the scene before the main point; but|verb + 는데, adjective + ㄴ데 or 은데|비가 오[는데] 우산이 없어요.=It is raining, but I have no umbrella.|이 가방은 [비싼데] 안 예뻐요.=This bag is expensive, but it isn't pretty.
-(으)면서|while doing|stem + 면서 after a vowel, 으면서 after a consonant|음악을 [들으면서] 공부해요.=I study while listening to music.|커피를 [마시면서] 책을 읽어요.=I read a book while drinking coffee.
-게 되다|to come to; to end up|stem + 게 + 됐어요|한국에서 살[게 됐어요].=I ended up living in Korea.|그 사람을 좋아하[게 됐어요].=I came to like that person.
-아 / 어지다|to become|adjective stem + 아져요 or 어져요, past 아졌어요 or 어졌어요|날씨가 [추워졌어요].=The weather has got cold.|방이 [깨끗해졌어요].=The room has become clean.
-(으)ㄴ / 는 것 같다|it seems; I think|verb + 는 것 같아요, adjective + ㄴ or 은 것 같아요|비가 [오는 것 같아요].=It seems to be raining.|그 사람은 [바쁜 것 같아요].=That person seems to be busy.
-기로 하다|to decide to|stem + 기로 했어요|내일 만나[기로 했어요].=We decided to meet tomorrow.|담배를 끊[기로 했어요].=I decided to stop smoking.
-자마자|as soon as|stem + 자마자|집에 오[자마자] 잤어요.=I went to sleep as soon as I got home.|일어나[자마자] 물을 마셔요.=I drink water as soon as I get up.
-기 전에 / -(으)ㄴ 후에|before doing; after doing|stem + 기 전에; stem + ㄴ or 은 + 후에|자[기 전에] 책을 읽어요.=I read a book before I go to sleep.|밥을 먹[은 후에] 산책해요.=I take a walk after eating.
-다고 하다|telling what someone said|verb + ㄴ다고 or 는다고, adjective + 다고, + 해요 or 했어요|친구가 내일 [온다고] 했어요.=My friend said that he is coming tomorrow.|내일은 [춥다고] 해요.=They say that it will be cold tomorrow.
-게|makes an adjective say how something is done|adjective stem + 게|[맛있게] 드세요.=Enjoy your meal.|이름을 [크게] 쓰세요.=Write your name in big letters.
-(으)ㄹ 때|when; at the time of|stem + ㄹ 때 after a vowel, 을 때 after a consonant; noun + 때|시간이 [있을 때] 운동해요.=I exercise when I have time.|집에 [갈 때] 버스를 타요.=I take the bus when I go home.
-아도 / 어도|even if; although|stem + 아도 or 어도; 하다 becomes 해도|비가 [와도] 갈 거예요.=I will go even if it rains.|약을 [먹어도] 아파요.=It hurts although I took medicine.
-(으)ㄹ수록|the more …, the more …|stem + ㄹ수록 after a vowel, 을수록 after a consonant|이 노래는 [들을수록] 좋아요.=The more I hear this song, the better I like it.|한국어는 [배울수록] 재미있어요.=The more I learn Korean, the more fun it is.
열리다, 들리다 (피동)|something happens or is done to it|some verbs have a passive partner with 이, 히, 리 or 기: 열다 → 열리다, 듣다 → 들리다|문이 [열렸어요].=The door opened.|음악이 [들려요].=I can hear music.`,
});
