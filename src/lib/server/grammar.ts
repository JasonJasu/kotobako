// Grammar points for N5 to N3. Levels are estimates, like all JLPT lists.
// Each line: pattern | meaning | how to form it | example | example. Brackets mark the pattern: 食べ[ています]。=translation
export interface GrammarPoint { pattern: string; level: number; meaning: string; form: string; examples: { text: string; key: string; at: number; en: string }[] }

const POINTS: Record<number, string> = {
  5: `
〜です|to be; is, am, are (polite)|noun or adjective + です|私は学生[です]。=I am a student.|この本は面白い[です]。=This book is interesting.
〜は〜です（主題）|as for ...; marks the topic|topic + は + comment|今日[は]月曜日です。=Today is Monday.|兄[は]背が高いです。=My older brother is tall.
〜か（質問）|question marker|sentence + か|これは何です[か]。=What is this?|明日は休みです[か]。=Is tomorrow a day off?
〜も|also; too|noun + も (replaces は, が and を)|私[も]行きます。=I will go too.|これ[も]ください。=This one too, please.
〜の（所有）|'s; of; belonging to|noun + の + noun|これは母[の]かばんです。=This is my mother's bag.|日本語[の]先生に会いました。=I met a teacher of Japanese.
〜を|marks the object of an action|noun + を + verb|毎朝コーヒー[を]飲みます。=I drink coffee every morning.|本[を]読みました。=I read a book.
〜に（時間・場所）|at, on, in; to (a time, a place or a destination)|time or place + に|七時[に]起きます。=I get up at seven.|机の上[に]本があります。=There is a book on the desk.
〜で（場所・手段）|at, in (where an action happens); by, with (means)|place or means + で|図書館[で]勉強します。=I study at the library.|電車[で]行きましょう。=Let's go by train.
〜へ|to; towards (a direction)|place + へ|来年日本[へ]行きます。=I will go to Japan next year.|駅[へ]歩いています。=I am walking to the station.
〜と（一緒に）|with; and (a complete list)|noun + と|友達[と]映画を見ました。=I watched a film with a friend.|パン[と]卵を買いました。=I bought bread and eggs.
〜から〜まで|from ... to ...; from ... until ...|noun + から, noun + まで|九時[から]五時まで働きます。=I work from nine to five.|家から駅[まで]歩きました。=I walked from home to the station.
〜や|and; or (some examples of many)|noun + や + noun|机の上に本[や]ペンがあります。=There are books, pens and so on, on the desk.|魚[や]肉を食べます。=I eat things like fish and meat.
〜があります|there is (things); to have|noun + があります|近くに公園[があります]。=There is a park nearby.|明日テスト[があります]。=I have a test tomorrow.
〜がいます|there is (people and animals); to have|noun + がいます|庭に猫[がいます]。=There is a cat in the garden.|姉が二人[います]。=I have two older sisters.
〜ませんか|won't you ...? (an invitation)|verb stem + ませんか|一緒に食べ[ませんか]。=Won't you eat with me?|映画を見に行き[ませんか]。=Would you like to go and see a film?
〜ましょう|let's ...|verb stem + ましょう|少し休み[ましょう]。=Let's rest a little.|駅で会い[ましょう]。=Let's meet at the station.
〜たい|want to do|verb stem + たい (conjugates like an い-adjective)|日本に住み[たい]です。=I want to live in Japan.|水が飲み[たい]。=I want to drink water.
〜がほしい|to want (a thing)|noun + がほしい|新しい靴[がほしい]です。=I want new shoes.|もっと時間[がほしい]。=I want more time.
〜てください|please do ...|verb て-form + ください|ここに名前を書い[てください]。=Please write your name here.|ちょっと待っ[てください]。=Please wait a moment.
〜ないでください|please don't ...|verb ない-form + でください|ここで写真を撮ら[ないでください]。=Please don't take photos here.|心配し[ないでください]。=Please don't worry.
〜ている|to be doing; to be in a state|verb て-form + いる|今、本を読ん[でいる]。=I am reading a book now.|兄は結婚し[ています]。=My older brother is married.
〜てもいい|may; it is OK to ...|verb て-form + もいい|ここに座っ[てもいい]ですか。=May I sit here?|もう帰っ[てもいい]です。=You may go home now.
〜てはいけない|must not ...|verb て-form + はいけない|ここでたばこを吸っ[てはいけない]。=You must not smoke here.|授業中に寝[てはいけません]。=You must not sleep in class.
〜なければならない|must; have to ...|verb ない-form without ない + なければならない|薬を飲ま[なければならない]。=I have to take medicine.|明日早く起き[なければなりません]。=I have to get up early tomorrow.
〜なくてもいい|don't have to ...|verb ない-form without ない + なくてもいい|全部食べ[なくてもいい]ですよ。=You don't have to eat it all.|明日は来[なくてもいい]です。=You don't need to come tomorrow.
〜たことがある|have done before (experience)|verb た-form + ことがある|富士山に登っ[たことがある]。=I have climbed Mount Fuji.|すしを食べ[たことがあります]か。=Have you ever eaten sushi?
〜たり〜たりする|do things like ... and ...|verb た-form + り, repeated, + する|休みの日は本を読ん[だり]映画を見たりします。=On days off I do things like read books and watch films.|雨が降っ[たり]やんだりしている。=It keeps raining on and off.
〜てから|after doing ...|verb て-form + から|手を洗っ[てから]食べます。=I eat after washing my hands.|宿題をし[てから]寝ました。=I went to bed after doing my homework.
〜前に|before ...|dictionary form + 前に; noun + の前に|寝る[前に]歯を磨きます。=I brush my teeth before going to bed.|食事の[前に]手を洗ってください。=Please wash your hands before the meal.
〜から（理由）|because; so|sentence + から|暑い[から]窓を開けます。=It is hot, so I will open the window.|時間がない[から]急ぎましょう。=We have no time, so let's hurry.
〜が（逆接）|but|sentence + が|日本語は難しいです[が]、楽しいです。=Japanese is difficult, but it is fun.|行きたいです[が]、時間がありません。=I want to go, but I have no time.
〜より|more than ...; compared with|noun + より|電車はバス[より]速いです。=The train is faster than the bus.|今日は昨日[より]寒い。=Today is colder than yesterday.
〜のほうが|... is more (of two things)|noun + のほうが; plain verb + ほうが|私は犬[のほうが]好きです。=I like dogs more.|この店[のほうが]安いです。=This shop is cheaper.
〜が好き|to like|noun + が好き|音楽[が好き]です。=I like music.|弟は甘い物[が好き]だ。=My little brother likes sweet things.
`,
  4: `
〜ことができる|can; to be able to ...|dictionary form + ことができる|私は泳ぐ[ことができる]。=I can swim.|ここで切符を買う[ことができます]。=You can buy tickets here.
〜つもり|to intend to ...|dictionary form or ない-form + つもり|来年結婚する[つもり]です。=I intend to get married next year.|もう会わない[つもり]だ。=I don't plan to meet them again.
〜予定|to be scheduled to ...|dictionary form + 予定; noun + の予定|会議は三時に始まる[予定]です。=The meeting is scheduled to start at three.|来週出発の[予定]だ。=We are due to leave next week.
〜ようと思う|to think of doing ...|volitional form + と思う|早く寝[ようと思う]。=I think I will go to bed early.|会社を辞め[ようと思って]います。=I am thinking of leaving my job.
〜と思う|to think that ...|plain form + と思う|明日は雨が降る[と思う]。=I think it will rain tomorrow.|この映画は面白い[と思います]。=I think this film is interesting.
〜と言う|to say that ...|plain form or quote + と言う|彼は来ない[と言った]。=He said he would not come.|母は疲れた[と言って]います。=My mother says she is tired.
〜たら|if; when (once something has happened)|plain past + ら|雨が降っ[たら]、行きません。=If it rains, I won't go.|駅に着い[たら]電話してください。=Call me when you get to the station.
〜ば|if ... (a condition)|verb ば-form; い-adjective without い + ければ|安けれ[ば]買います。=I will buy it if it is cheap.|薬を飲め[ば]治ります。=You will get better if you take medicine.
〜なら|if it is ...; if you mean ...|noun or plain form + なら|日本語[なら]話せます。=If it's Japanese, I can speak it.|京都に行く[なら]、春がいいです。=If you're going to Kyoto, spring is good.
〜と（条件）|whenever; if ..., then always ...|dictionary form or ない-form + と|春になる[と]桜が咲く。=When spring comes, the cherry trees bloom.|このボタンを押す[と]水が出ます。=Water comes out when you press this button.
〜ても|even if; even though ...|verb て-form + も|雨が降っ[ても]行きます。=I will go even if it rains.|何度読ん[でも]分からない。=I don't understand however often I read it.
〜ので|because; so (softer than から)|plain form + ので; noun or な-adjective + なので|風邪を引いた[ので]休みます。=I have caught a cold, so I will stay home.|静かな[ので]よく眠れます。=It is quiet, so I sleep well.
〜のに|although; even though|plain form + のに; noun or な-adjective + なのに|薬を飲んだ[のに]治らない。=I took medicine, but I am not getting better.|日曜日な[のに]仕事がある。=I have work even though it is Sunday.
〜すぎる|too much; to overdo|verb stem or adjective stem + すぎる|昨日食べ[すぎた]。=I ate too much yesterday.|このかばんは高[すぎる]。=This bag is too expensive.
〜やすい|easy to ...|verb stem + やすい|この漢字は覚え[やすい]。=This kanji is easy to remember.|この靴は歩き[やすい]です。=These shoes are easy to walk in.
〜にくい|hard to ...|verb stem + にくい|この字は小さくて読み[にくい]。=These letters are small and hard to read.|先生には聞き[にくい]です。=It is hard to ask the teacher.
〜てみる|to try doing ... and see|verb て-form + みる|新しい店に行っ[てみた]。=I tried going to the new shop.|この服を着[てみて]ください。=Please try these clothes on.
〜ておく|to do in advance; to leave as it is|verb て-form + おく|ビールを冷やし[ておく]。=I will chill the beer beforehand.|切符を買っ[ておきました]。=I bought the tickets in advance.
〜てしまう|to finish doing; to do by accident|verb て-form + しまう|財布をなくし[てしまった]。=I lost my wallet.|宿題は全部やっ[てしまいました]。=I have finished all my homework.
〜てあげる|to do something for someone|verb て-form + あげる|妹に本を読ん[であげた]。=I read a book to my little sister.|友達に傘を貸し[てあげました]。=I lent my friend an umbrella.
〜てくれる|someone does something for me|verb て-form + くれる|友達が手伝っ[てくれた]。=My friend helped me.|母がケーキを作っ[てくれました]。=My mother made me a cake.
〜てもらう|to have someone do something for me|person + に + verb て-form + もらう|先生に漢字を教え[てもらった]。=I had the teacher teach me kanji.|兄に駅まで送っ[てもらいました]。=I had my brother take me to the station.
〜そうだ（様子）|looks like; seems about to ...|verb stem or adjective stem + そうだ|このケーキはおいし[そうだ]。=This cake looks delicious.|雨が降り[そうです]。=It looks like it is about to rain.
〜そうだ（伝聞）|I hear that ...; they say ...|plain form + そうだ|明日は雪が降る[そうだ]。=I hear it will snow tomorrow.|あの店は安い[そうです]。=They say that shop is cheap.
〜ようだ|it seems that ...; to be like ...|plain form + ようだ; noun + のようだ|誰もいない[ようだ]。=It seems nobody is here.|まるで夢の[ようだ]。=It is just like a dream.
〜かもしれない|might; maybe|plain form + かもしれない|明日は忙しい[かもしれない]。=I might be busy tomorrow.|彼はもう帰った[かもしれません]。=He may have gone home already.
〜はずだ|should be; I expect that ...|plain form + はずだ|荷物は今日届く[はずだ]。=The parcel should arrive today.|彼は知っている[はずです]。=He is supposed to know.
〜たほうがいい|had better ...|verb た-form + ほうがいい|早く寝[たほうがいい]。=You had better go to bed early.|病院に行っ[たほうがいい]ですよ。=You should go to the hospital.
〜ながら|while doing ... (two actions at once)|verb stem + ながら|音楽を聞き[ながら]勉強する。=I study while listening to music.|歩き[ながら]話しましょう。=Let's talk while we walk.
〜ようになる|to come to ...; to reach the point where ...|dictionary form or potential form + ようになる|漢字が読める[ようになった]。=I have become able to read kanji.|最近早く起きる[ようになりました]。=Lately I have started getting up early.
〜ようにする|to make an effort to ...|dictionary form or ない-form + ようにする|毎日運動する[ようにしている]。=I try to exercise every day.|忘れない[ようにします]。=I will make sure not to forget.
〜ために|in order to ...; for the sake of ...|dictionary form + ために; noun + のために|家を買う[ために]貯金している。=I am saving in order to buy a house.|健康の[ために]野菜を食べます。=I eat vegetables for my health.
〜し|and what's more; giving reasons|plain form + し|この店は安い[し]、おいしい。=This place is cheap, and it is tasty too.|雨だ[し]、家にいよう。=It is raining, so let's stay at home.
〜られる（受身）|to be done; passive|verb ない-stem + れる / られる|先生に褒め[られた]。=I was praised by the teacher.|この寺は五百年前に建て[られました]。=This temple was built five hundred years ago.
`,
  3: `
〜ことにする|to decide to ...|dictionary form or ない-form + ことにする|毎日走る[ことにした]。=I decided to run every day.|今日は出かけない[ことにします]。=I will stay in today.
〜ことになる|it has been decided that ...|dictionary form or ない-form + ことになる|来月大阪に引っ越す[ことになった]。=It has been decided that I will move to Osaka next month.|会議は中止する[ことになりました]。=It was decided to cancel the meeting.
〜ばかり|have just done; nothing but ...|verb た-form + ばかり; noun + ばかり|今着いた[ばかり]です。=I have only just arrived.|弟はゲーム[ばかり]している。=My little brother does nothing but play games.
〜ところだ|to be about to ...; to have just ...|dictionary form, ている or た-form + ところだ|今から出かける[ところだ]。=I am just about to go out.|ちょうど食べ終わった[ところです]。=I have just finished eating.
〜たばかりに|simply because (with a bad result)|plain past + ばかりに|うそをついた[ばかりに]、友達をなくした。=I lost a friend just because I told a lie.|道を間違えた[ばかりに]、遅刻してしまった。=I was late simply because I took the wrong road.
〜おかげで|thanks to ...|plain form + おかげで; noun + のおかげで|先生の[おかげで]合格しました。=I passed thanks to my teacher.|薬を飲んだ[おかげで]元気になった。=I got better thanks to the medicine.
〜せいで|because of ... (blame)|plain form + せいで; noun + のせいで|雨の[せいで]試合が中止になった。=The match was called off because of the rain.|寝不足の[せいで]頭が痛い。=My head hurts from lack of sleep.
〜うちに|while; before it changes|plain present, adjective or noun + の + うちに|熱い[うちに]食べてください。=Please eat it while it is hot.|暗くならない[うちに]帰ろう。=Let's go home before it gets dark.
〜間に|while; during|plain form + 間に; noun + の間に|寝ている[間に]雪が降った。=It snowed while I was asleep.|夏休みの[間に]本を十冊読んだ。=I read ten books during the summer holidays.
〜によって|by; depending on|noun + によって|国[によって]習慣が違う。=Customs differ from country to country.|この小説は有名な作家[によって]書かれた。=This novel was written by a famous author.
〜について|about; concerning|noun + について|日本の歴史[について]調べています。=I am looking into the history of Japan.|将来[について]話し合った。=We talked about the future.
〜に対して|towards; against; in contrast to|noun + に対して|彼は誰[に対して]も親切だ。=He is kind to everyone.|その意見[に対して]反対の声が上がった。=Voices were raised against that opinion.
〜として|as; in the role of|noun + として|通訳[として]働いている。=I work as an interpreter.|彼は歌手[として]有名です。=He is famous as a singer.
〜にとって|for; from the point of view of|noun + にとって|私[にとって]家族が一番大切だ。=For me, family matters most.|外国人[にとって]漢字は難しい。=Kanji are hard for foreigners.
〜わけではない|it doesn't mean that ...; not necessarily|plain form + わけではない|嫌いな[わけではない]が、あまり食べない。=It is not that I dislike it, but I don't eat it much.|お金があれば幸せになれる[わけではない]。=Having money does not mean you will be happy.
〜わけにはいかない|can't very well ... (it wouldn't be right)|dictionary form + わけにはいかない|大事な会議なので休む[わけにはいかない]。=It is an important meeting, so I can't take the day off.|約束したから、断る[わけにはいかない]。=I promised, so I can't refuse.
〜はずがない|cannot be; there is no way that ...|plain form + はずがない|彼がそんなことを言う[はずがない]。=There is no way he would say that.|こんなに難しい問題が解ける[はずがない]。=There is no way I can solve a problem this hard.
〜べきだ|should; ought to|dictionary form + べきだ|約束は守る[べきだ]。=You should keep your promises.|もっと早く言う[べきだった]。=I should have said so sooner.
〜らしい|I hear that ...; typical of|plain form + らしい; noun + らしい|あの二人は結婚する[らしい]。=Apparently those two are getting married.|今日は春[らしい]天気だ。=Today's weather is just like spring.
〜みたいだ|looks like; seems (casual)|plain form or noun + みたいだ|外は寒い[みたいだ]。=It seems to be cold outside.|彼女の話は夢[みたいだ]。=Her story is like a dream.
〜さえ〜ば|if only; as long as|noun + さえ + ば-form|時間[さえ]あれば、旅行に行きたい。=If only I had time, I would like to travel.|君[さえ]よければ、一緒に行こう。=As long as it is all right with you, let's go together.
〜ば〜ほど|the more ..., the more ...|ば-form + dictionary form + ほど|考えれば考える[ほど]分からなくなる。=The more I think about it, the less I understand.|練習すればする[ほど]上手になる。=The more you practise, the better you get.
`,
};

export const GRAMMAR: GrammarPoint[] = Object.entries(POINTS).flatMap(([level, lines]) => lines.trim().split("\n").map((line) => {
  const [pattern, meaning, form, ...examples] = line.split("|");
  return {
    pattern, meaning, form, level: Number(level),
    examples: examples.map((e) => {
      const [marked, en] = e.split("=");
      const [, before, key, after] = marked.match(/^(.*)\[(.+)\](.*)$/)!;
      return { text: before + key + after, key, at: before.length, en };
    }),
  };
})).sort((a, b) => b.level - a.level);

export const grammarCard = (p: GrammarPoint) => ({
  word: p.pattern, language: "Japanese", reading: null,
  meaning: `${p.meaning}\n${p.form}`, translation: p.meaning,
  examples: p.examples.map((e) => `${e.text}\n${e.en}`), words: [],
  difficulty_hint: p.level === 5 ? "beginner" : "intermediate", frequency_hint: "common", word_class: "grammar",
});
