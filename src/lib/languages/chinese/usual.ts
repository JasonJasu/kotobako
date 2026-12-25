// The reading to show first and the everyday meaning, where CC-CEDICT starts with a rare one: 说 is "to speak" before "to persuade".
// word pinyin=meaning. The meaning is left out when only the order was wrong; a second spelling is the traditional one, which tells 後 from 后.
import { usualMeanings } from "../shared";

const LIST = `
说 shuō|看 kàn|吧 ba|吗 ma|几 jǐ|听 tīng|读 dú|着 zhe=(shows that something is going on)|得 de|比 bǐ|跑 pǎo|药/藥 yào|累 lèi|更 gèng|底 dǐ|骑 qí|胖 pàng|页 yè|脏 zāng|场 chǎng|转 zhuǎn|强 qiáng|重 zhòng|约 yuē|弄 nòng|证/證 zhèng
背 bèi|汤 tāng|厂 chǎng|弹 tán|答 dá|趟 tàng|云/雲 yún|汗 hàn|咸/鹹 xián|咳 ké|落 luò|困/睏 kùn|哦 ò|啦 la|处 chù|刷 shuā
东西 dōng xi|多少 duō shao|便宜 pián yi|告诉 gào su|妻子 qī zi|地方 dì fang|故事 gù shi|结果 jié guǒ|重点 zhòng diǎn|教授 jiào shòu|生意 shēng yi|说法 shuō fa|好处 hǎo chu|教学 jiào xué|大夫 dài fu|大爷 dà ye|买卖 mǎi mai
后/後 hòu=back; behind; after|里/裡 lǐ=in; inside|号 hào=number; date|打 dǎ=to hit; to play (a game); to make (a call)|正 zhèng=just (doing); straight; upright|离 lí=away from; to leave|才 cái=only; only then; just now
行 xíng=OK; all right; to go|台/臺 tái=platform; (classifier for machines)|节 jié=festival; section; (classifier for lessons)|张 zhāng=(classifier for flat things: paper, tables); to open|照 zhào=to take (a photo); to shine; according to
当 dāng=to be; to act as; when|片 piàn=thin piece; slice; film|项 xiàng=(classifier for items, tasks); item|种 zhǒng=kind; type; seed|干/幹 gàn=to do; to work|卡 kǎ=card; to block|差 chà=to be short of; bad
给 gěi=to give; to; for|太 tài=too; very|点 diǎn=o'clock; a little; point; to order|真 zhēn=really; true|热 rè=hot; to warm up|块 kuài=piece; yuan (money)|穿 chuān=to wear; to put on|被 bèi=by (passive); quilt
把 bǎ=(puts the object before the verb); to hold; (classifier for things with a handle)|就 jiù=then; at once; just; only|跟 gēn=with; and; to follow|带 dài=to bring; to take along; belt|老 lǎo=old; always|总 zǒng=always; general; total
刚 gāng=just; just now|为 wèi=for; because of|让 ràng=to let; to make (someone do); to yield|叫 jiào=to be called; to call; to shout|件 jiàn=(classifier for clothes, matters); item|条 tiáo=(classifier for long, thin things); strip
本 běn=(classifier for books); root; this|次 cì=time (once, twice…); next|位 wèi=(polite classifier for people); position|市 shì=city; market|米 mǐ=metre; rice|层 céng=floor; layer|遍 biàn=time; once through; everywhere
店 diàn=shop; inn|男 nán=male; man|晚 wǎn=late; evening|日 rì=day; date; sun|月 yuè=month; moon|分 fēn=minute; point; cent; to divide|字 zì=character; word|动 dòng=to move; to touch|面/面 miàn=face; surface; side
课 kè=lesson; class|楼 lóu=building; floor|站 zhàn=station; stop; to stand|开 kāi=to open; to turn on; to drive (a car)|快 kuài=fast; soon|进 jìn=to enter; to go in|送 sòng=to give (a present); to deliver; to see off
包 bāo=bag; to wrap|信 xìn=letter; to believe|连 lián=even; to connect|座 zuò=(classifier for buildings, mountains); seat|挺 tǐng=quite; very; straight|装 zhuāng=to put in; to install; to pretend
拍 pāi=to take (a photo); to pat; to clap|帅 shuài=handsome|棒 bàng=great; stick|响 xiǎng=to ring; loud; sound|值 zhí=to be worth; value|寄 jì=to send by post; to entrust|订 dìng=to book; to order|最 zuì=most; -est
和 hé=and; with|在 zài=to be at; in; at|对 duì=right; correct; to; towards|想 xiǎng=to want to; to think; to miss|些 xiē=some; a few|哪 nǎ=which; where|请 qǐng=please; to ask; to invite|别 bié=don't; other
岁 suì=year (of age)|双 shuāng=pair; double|段 duàn=(classifier for stretches of time, road, text); section|借 jiè=to borrow; to lend|接 jiē=to pick up (someone); to receive; to connect|急 jí=anxious; urgent
封 fēng=(classifier for letters); to seal|园 yuán=garden; park|队 duì=team; queue|部 bù=part; department; ministry|组 zǔ=group; to form|首 shǒu=(classifier for songs, poems); head; first|光 guāng=light; only; used up
城 chéng=city; city wall|牌 pái=sign; brand; card|顿 dùn=(classifier for meals); to pause|幅 fú=(classifier for paintings); width|篇 piān=(classifier for articles); sheet|费 fèi=fee; to cost; to spend|脱 tuō=to take off (clothes); to shed
缺 quē=to lack; to be short of|减 jiǎn=to reduce; to subtract|敲 qiāo=to knock; to hit|成 chéng=to become; to succeed|于 yú=in; at; to; from|因 yīn=because; cause|局 jú=bureau; office|同 tóng=same; with
以 yǐ=with; by means of; in order to|其 qí=his; her; its; their; that|所 suǒ=place; (classifier for houses, schools); that which|报 bào=newspaper; to report|经 jīng=to go through; after; classic text
`;

export const USUAL = new Map(LIST.trim().split(/[|\n]/).map((entry) => {
  const [, word, traditional, pinyin, meaning] = entry.match(/^([^ /]+)(?:\/(\S+))? ([^=]+)(?:=(.+))?$/)!;
  return [`${word} ${pinyin}`, { traditional, meaning }];
}));

// The same for meanings only, where neither the dictionary nor the example sentences (see first-meanings.json) start with the usual one.
// These need no new install.
export const USUAL_MEANING = usualMeanings(`
活动||activity; event; to move about
活動||activity; event; to move about
表||form, table; watch; surface
码||number, code; (unit of length) yard
不过|but
不過|but
收入|income
除非|unless
每|every
好像|to seem like
妈|mother
媽|mother
`);
