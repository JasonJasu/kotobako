// The pinyin table: every syllable with an everyday character that is read like that.
import type { LetterTable } from "../writing";

// character reading meaning; the reading decides its place
const SYLLABLES = `
啊 ā ah!; 哦 ò oh, I see; 饿 è hungry; 二 èr two; 爱 ài to love; 傲 ào proud; 偶 ǒu by chance; 安 ān peaceful; 恩 ēn kindness; 昂 áng to raise the head
八 bā eight; 波 bō wave; 白 bái white; 杯 bēi cup; 包 bāo bag; 办 bàn to deal with; 本 běn (counts books); 帮 bāng to help; 蹦 bèng to hop; 笔 bǐ pen; 别 bié don't; 表 biǎo watch; 变 biàn to change; 宾 bīn guest; 病 bìng illness; 不 bù not
怕 pà to be afraid; 破 pò broken; 拍 pāi to pat; 陪 péi to keep company; 跑 pǎo to run; 剖 pōu to cut open; 盘 pán plate; 盆 pén basin; 旁 páng side; 朋 péng friend; 皮 pí skin; 瞥 piē to glance; 票 piào ticket; 骗 piàn to deceive; 拼 pīn to put together; 平 píng flat; 普 pǔ general
妈 mā mum; 摸 mō to touch; 么 me (in 什么, what); 买 mǎi to buy; 每 měi every; 猫 māo cat; 某 mǒu some, a certain; 慢 màn slow; 门 mén door; 忙 máng busy; 梦 mèng dream; 米 mǐ rice; 灭 miè to go out; 秒 miǎo second; 谬 miù mistaken; 面 miàn noodles; face; 民 mín the people; 明 míng bright; 木 mù wood
法 fǎ law; 佛 fó Buddha; 飞 fēi to fly; 否 fǒu to deny; 饭 fàn meal; 粉 fěn powder; 放 fàng to put; 风 fēng wind; 父 fù father
大 dà big; 德 dé virtue; 带 dài to bring; 到 dào to arrive; 豆 dòu bean; 但 dàn but; 党 dǎng party; 等 děng to wait; 低 dī low; 爹 diē dad; 掉 diào to fall; 丢 diū to lose; 店 diàn shop; 顶 dǐng top; 读 dú to read; 多 duō many; 对 duì correct; 短 duǎn short; 顿 dùn (counts meals); 东 dōng east
他 tā he; 特 tè special; 太 tài too; 套 tào set; 头 tóu head; 谈 tán to talk; 糖 táng sugar; 疼 téng to hurt; 题 tí question; 铁 tiě iron; 跳 tiào to jump; 天 tiān sky; day; 听 tīng to listen; 图 tú picture; 脱 tuō to take off; 腿 tuǐ leg; 团 tuán group; 吞 tūn to swallow; 同 tóng same
拿 ná to take; 呢 ne and …?; 奶 nǎi milk; 内 nèi inside; 脑 nǎo brain; 男 nán man; 嫩 nèn tender; 囊 náng bag; 能 néng can; 你 nǐ you; 捏 niē to pinch; 鸟 niǎo bird; 牛 niú cow; 年 nián year; 您 nín you (polite); 娘 niáng mother; 凝 níng to thicken; 努 nǔ to make an effort; 诺 nuò promise; 暖 nuǎn warm; 农 nóng farming; 女 nǚ woman; 虐 nüè cruel
拉 lā to pull; 乐 lè happy; 来 lái to come; 类 lèi kind; 老 lǎo old; 楼 lóu building; 蓝 lán blue; 狼 láng wolf; 冷 lěng cold; 里 lǐ inside; 俩 liǎ the two; 列 liè row; 料 liào material; 六 liù six; 脸 liǎn face; 林 lín forest; 两 liǎng two; 零 líng zero; 路 lù road; 锣 luó gong; 乱 luàn untidy; 轮 lún wheel; 龙 lóng dragon; 旅 lǚ to travel; 略 lüè brief
尬 gà (in 尴尬, awkward); 歌 gē song; 该 gāi should; 给 gěi to give; 高 gāo tall; 狗 gǒu dog; 敢 gǎn to dare; 跟 gēn with; 钢 gāng steel; 耕 gēng to plough; 古 gǔ ancient; 瓜 guā melon; 国 guó country; 怪 guài strange; 贵 guì expensive; 关 guān to close; 滚 gǔn to roll; 光 guāng light; 工 gōng work
卡 kǎ card; 课 kè lesson; 开 kāi to open; 考 kǎo to take an exam; 口 kǒu mouth; 砍 kǎn to chop; 肯 kěn to be willing; 抗 kàng to resist; 坑 kēng pit; 哭 kū to cry; 夸 kuā to praise; 阔 kuò wide; 快 kuài fast; 亏 kuī loss; 宽 kuān broad; 困 kùn sleepy; 矿 kuàng mine; 孔 kǒng hole
哈 hā ha; 河 hé river; 海 hǎi sea; 黑 hēi black; 好 hǎo good; 后 hòu behind; 汉 hàn Han Chinese; 很 hěn very; 航 háng to sail; 恒 héng constant; 湖 hú lake; 花 huā flower; 火 huǒ fire; 坏 huài bad; 回 huí to return; 换 huàn to exchange; 婚 hūn marriage; 黄 huáng yellow; 红 hóng red
鸡 jī chicken; 家 jiā home; 姐 jiě older sister; 叫 jiào to call; 九 jiǔ nine; 件 jiàn (counts clothes); 今 jīn now; 讲 jiǎng to speak; 静 jìng quiet; 窘 jiǒng embarrassed; 举 jǔ to raise; 决 jué to decide; 捐 juān to donate; 军 jūn army
七 qī seven; 恰 qià just right; 切 qiē to cut; 桥 qiáo bridge; 球 qiú ball; 钱 qián money; 琴 qín stringed instrument; 墙 qiáng wall; 请 qǐng please; 穷 qióng poor; 去 qù to go; 缺 quē to lack; 全 quán whole; 群 qún crowd
西 xī west; 下 xià under; 写 xiě to write; 小 xiǎo small; 修 xiū to repair; 先 xiān first; 新 xīn new; 想 xiǎng to think; 姓 xìng surname; 熊 xióng bear; 需 xū to need; 学 xué to learn; 选 xuǎn to choose; 寻 xún to look for
眨 zhǎ to blink; 这 zhè this; 摘 zhāi to pick; 找 zhǎo to look for; 周 zhōu week; 站 zhàn station; 真 zhēn real; 张 zhāng (counts paper); 整 zhěng whole; 纸 zhǐ paper; 猪 zhū pig; 抓 zhuā to grab; 桌 zhuō table; 拽 zhuài to pull; 追 zhuī to chase; 专 zhuān special; 准 zhǔn accurate; 装 zhuāng to install; 钟 zhōng clock
茶 chá tea; 车 chē car; 拆 chāi to take apart; 炒 chǎo to fry; 抽 chōu to draw out; 产 chǎn to produce; 晨 chén morning; 唱 chàng to sing; 成 chéng to become; 吃 chī to eat; 出 chū to go out; 戳 chuō to poke; 踹 chuài to kick; 吹 chuī to blow; 船 chuán boat; 春 chūn spring; 床 chuáng bed; 虫 chóng insect
傻 shǎ silly; 蛇 shé snake; 晒 shài to dry in the sun; 谁 shéi who; 少 shǎo few; 手 shǒu hand; 山 shān mountain; 深 shēn deep; 伤 shāng wound; 生 shēng to be born; 十 shí ten; 书 shū book; 刷 shuā to brush; 说 shuō to speak; 摔 shuāi to fall over; 水 shuǐ water; 拴 shuān to tie up; 顺 shùn smooth; 双 shuāng pair
热 rè hot; 绕 rào to go around; 肉 ròu meat; 染 rǎn to dye; 人 rén person; 让 ràng to let; 扔 rēng to throw; 日 rì sun; day; 如 rú as, like; 弱 ruò weak; 瑞 ruì lucky; 软 ruǎn soft; 润 rùn moist; 容 róng to contain
杂 zá mixed; 责 zé duty; 在 zài at; 贼 zéi thief; 早 zǎo early; 走 zǒu to walk; 咱 zán we; 怎 zěn how; 脏 zāng dirty; 增 zēng to increase; 字 zì character; 组 zǔ group; 坐 zuò to sit; 嘴 zuǐ mouth; 钻 zuān to drill; 尊 zūn to respect; 总 zǒng always
擦 cā to wipe; 册 cè volume; 菜 cài dish; vegetable; 草 cǎo grass; 凑 còu to put together; 蚕 cán silkworm; 岑 cén (a surname); 仓 cāng warehouse; 层 céng floor; 词 cí word; 醋 cù vinegar; 错 cuò wrong; 催 cuī to urge; 窜 cuàn to flee; 村 cūn village; 从 cóng from
洒 sǎ to sprinkle; 色 sè colour; 赛 sài to compete; 嫂 sǎo older brother's wife; 搜 sōu to search; 三 sān three; 森 sēn forest; 桑 sāng mulberry; 僧 sēng monk; 四 sì four; 速 sù speed; 所 suǒ place; 岁 suì year of age; 酸 suān sour; 孙 sūn grandson; 送 sòng to give
一 yī one; 牙 yá tooth; 夜 yè night; 药 yào medicine; 有 yǒu to have; 盐 yán salt; 音 yīn sound; 羊 yáng sheep; 赢 yíng to win; 用 yòng to use; 鱼 yú fish; 月 yuè moon; month; 远 yuǎn far; 云 yún cloud
五 wǔ five; 挖 wā to dig; 我 wǒ I; 外 wài outside; 位 wèi (counts people); 晚 wǎn late; 问 wèn to ask; 王 wáng king; 翁 wēng old man`;

// The same syllable in the 1st to 4th tone, with characters that are nearly always read like that; - where no everyday one is.
// me 么 and ne 呢 are left out: they have no tone
const TONES = `
a 啊--- o ---哦 e -额-饿 er -而尔二 ai 哎癌矮爱 ao 凹-袄傲 ou 鸥-偶- an 安-俺案 en 恩--- ang -昂-盎 ba 八拔把霸 bo 波博跛- bai 掰白百败 bei 杯-北备 bao 包雹保报 ban 班-板办 ben --本笨 bang 帮-榜棒
beng 崩--蹦 bi 逼鼻笔必 bie 憋别瘪- biao 标-表- bian 编-扁变 bin 宾--- bing 冰-饼病 bu --补不 pa 趴爬-怕 po 坡婆-破 pai 拍排-派 pei 胚陪-配 pao 抛袍跑炮 pou 剖--- pan 攀盘-判 pen 喷盆--
pang 乓旁-胖 peng 烹朋捧碰 pi 批皮匹譬 pie 瞥--- piao 飘瓢-票 pian 偏--骗 pin 拼频品聘 ping 乒平-- pu 扑葡普瀑 ma 妈麻马骂 mo 摸摩-末 mai -埋买卖 mei -眉每魅 mao 猫毛卯冒 mou -谋某-
man -馒满慢 men -门-- mang -忙莽- meng -盟猛梦 mi 咪迷米密 mie ---灭 miao 喵描秒妙 miu ---谬 mian -眠免面 min -民敏- ming -明-命 mu --母木 fa 发罚法- fo -佛-- fei 飞肥诽费 fou --否-
fan 翻繁反饭 fen 纷焚粉份 fang 方房访放 feng 风逢讽奉 fu 肤福府父 da 搭达打大 de -德-- dai 呆-歹带 dao 刀-导到 dou 兜-抖豆 dan 单-胆但 dang --党档 deng 灯-等瞪 di 低敌底地 die 爹蝶-- diao 雕--掉
diu 丢--- dian 颠-点店 ding 丁-顶定 du 督读堵度 duo 多夺躲惰 dui 堆--对 duan 端-短断 dun 吨-盹顿 dong 东-懂动 ta 他-塔蹋 te ---特 tai 胎台-太 tao 掏桃讨套 tou 偷头-透 tan 贪谈坦探 tang 汤糖躺趟
teng -疼-- ti 梯题体替 tie 贴-铁- tiao -条窕跳 tian 天甜舔- ting 听停挺- tu 突图土兔 tuo 脱陀妥拓 tui 推颓腿退 tuan -团-- tun 吞臀-- tong 通同统痛 na -拿哪那 nai --奶耐 nei --馁内
nao -挠脑- nan -男腩- nen ---嫩 nang -囊-- neng -能-- ni 妮尼你逆 nie 捏--涅 niao --鸟尿 niu 妞牛扭- nian -年碾念 nin -您-- niang -娘-酿 ning -凝-- nu -奴努怒 nuo -挪-诺 nuan --暖-
nong -农-弄 nü --女- nüe ---虐 la 拉--辣 le ---乐 lai -来-赖 lei -雷垒类 lao 捞劳老涝 lou -楼篓漏 lan -蓝览烂 lang -狼朗浪 leng --冷愣 li -离里力 lia --俩- lie ---列 liao -聊-料
liu -流柳六 lian -连脸练 lin 拎林凛吝 liang -良两辆 ling -零领令 lu 撸炉鲁路 luo -锣裸落 luan -孪卵乱 lun -轮-论 long -龙拢- lü -驴旅绿 lüe ---略 ga ---尬 ge 歌格-个 gai 该-改概 gei --给-
gao 高-搞告 gou 沟-狗购 gan 肝-敢- gen 跟--- gang 钢-港杠 geng 耕-耿- gu 姑-古故 gua 瓜-寡挂 guo 锅国果过 guai 乖-拐怪 gui 规-鬼贵 guan 关-管惯 gun --滚棍 guang 光-广逛 gong 工-巩共 ka 咖-卡-
ke 科咳可课 kai 开-慨- kao --考靠 kou 抠-口扣 kan 刊-砍看 ken --肯- kang 康--抗 keng 坑--- ku 哭-苦裤 kua 夸-垮跨 kuo ---阔 kuai ---快 kui 亏魁-馈 kuan 宽-款- kun 昆-捆困 kuang 筐狂-矿
kong 空-孔控 ha 哈--- he 呵河-贺 hai 嗨孩海害 hei 黑--- hao -毫好号 hou -猴吼后 han 酣寒喊汉 hen -痕很恨 hang -航-- heng 哼恒-- hu 忽湖虎护 hua 花华-化 huo -活火货 huai -怀-坏 hui 灰回悔会
huan -环缓换 hun 婚魂-- huang 荒黄谎- hong 烘红-- ji 鸡级己记 jia 家颊甲价 jie 接节姐界 jiao 交-脚叫 jiu 究-九就 jian 间-简件 jin 今-紧进 jiang 江-讲降 jing 经-景静 jiong --窘- ju 居局举剧
jue 撅决-- juan 捐--倦 jun 军--俊 qi 七其起气 qia 掐--恰 qie 切-且窃 qiao 敲桥巧窍 qiu 秋球糗- qian 千钱遣歉 qin 亲琴寝沁 qiang 枪墙抢- qing 清情请庆 qiong -穷-- qu 区渠取去 que 缺瘸-确 quan -全犬劝
qun -群-- xi 西习喜细 xia 虾峡-下 xie 些鞋写械 xiao 消淆小笑 xiu 修-朽秀 xian 先闲险现 xin 新--信 xiang 香详想向 xing 星形醒姓 xiong 胸熊-- xu 需徐许续 xue 靴学雪血 xuan 宣旋选炫 xun 熏寻-训 zha 渣闸眨诈
zhe 遮折者这 zhai 摘宅窄债 zhao 招-找照 zhou 周轴肘骤 zhan 沾-展站 zhen 真-诊震 zhang 张-掌账 zheng 争-整正 zhi 之直纸制 zhu 猪竹主住 zhua 抓--- zhuo 桌酌-- zhuai ---拽 zhui 追--坠 zhuan 专-转赚
zhun --准- zhuang 装--状 zhong 钟-肿众 cha 插茶-岔 che 车-扯彻 chai 拆柴-- chao 超潮炒- chou 抽筹丑臭 chan 搀缠产颤 chen -晨-衬 chang 昌常场唱 cheng 撑成逞- chi 吃持齿翅 chu 出除础触 chuo 戳--绰
chuai ---踹 chui 吹垂-- chuan 穿船喘串 chun 春纯蠢- chuang 窗床闯创 chong 充虫宠- sha 沙啥傻厦 she 奢蛇-社 shai 筛--晒 shei -谁-- shao 烧勺少绍 shou 收-手受 shan 山-闪善 shen 深神审甚
shang 伤-赏上 sheng 生绳省胜 shi 失十使事 shu 书熟属数 shua 刷-耍- shuo 说--硕 shuai 摔-甩帅 shui --水睡 shuan 拴--涮 shun --吮顺 shuang 双-爽- re --惹热 rao -饶扰绕 rou -柔-肉 ran -然染-
ren -人忍认 rang --壤让 reng 扔仍-- ri ---日 ru -如乳入 ruo ---弱 rui --蕊瑞 ruan --软- run ---润 rong -容冗- za -杂-- ze -责-- zai 灾-宰在 zei -贼-- zao 糟凿早造 zou --走奏
zan -咱-赞 zen --怎- zang 脏--葬 zeng 增--赠 zi 资-紫字 zu 租族组- zuo -昨左坐 zui --嘴最 zuan 钻--- zun 尊--- zong 宗-总纵 ca 擦--- ce ---册 cai 猜才彩菜 cao 操槽草- cou ---凑
can 餐蚕惨灿 cen -岑-- cang 仓--- ceng -层-蹭 ci 疵词此次 cu 粗--醋 cuo 搓--错 cui 催-璀脆 cuan 蹿--窜 cun 村存-- cong 聪从-- sa 撒-洒萨 se ---色 sai 腮--赛 sao 骚-嫂- sou 搜---
san 三-伞- sen 森--- sang 桑-嗓- seng 僧--- si 斯-死四 su 苏俗-速 suo 缩-所- sui 虽随髓岁 suan 酸--算 sun 孙-损- song 松-耸送 yi 一疑以意 ya 压牙雅亚 ye 椰-也夜 yao 腰摇咬药 you 优游有右
yan 烟盐眼验 yin 音银引印 yang 央羊养样 ying 英赢影硬 yong 拥-泳用 yu 迂鱼语预 yue 约--月 yuan 冤员远院 yun -云允运 wu 屋无五物 wa 挖-瓦袜 wo 窝-我握 wai 歪--外 wei 微维尾位 wan 弯玩晚万 wen 温文稳问
wang 汪王网望 weng 翁--瓮`;

const STARTS = ["–", ..."b p m f d t n l g k h j q x zh ch sh r z c s".split(" ")]; // – for none
// With no consonant in front, i, u and ü are written with y or w
const ALONE: Record<string, string> = {
  yi: "i", ya: "ia", ye: "ie", yao: "iao", you: "iu", yan: "ian", yin: "in", yang: "iang", ying: "ing", yong: "iong", wu: "u", wa: "ua", wo: "uo", wai: "uai", wei: "ui", wan: "uan", wen: "un", wang: "uang", weng: "ong",
  yu: "ü", yue: "üe", yuan: "üan", yun: "ün",
};
const TABLES: [title: string, ends: string, about: string][] = [
  ["Table: a, o, e", "a o e -i er ai ei ao ou an en ang eng", "The consonant on the left, the rest on top. -i after z, c, s, zh, ch, sh and r isn't ee: the consonant just goes on."],
  ["Table: i", "i ia ie iao iu ian in iang ing iong", "With no consonant in front, i is written y."],
  ["Table: u", "u ua uo uai ui uan un uang ong", "With no consonant in front, u is written w."],
  ["Table: ü", "ü üe üan ün", "After j, q, x and y the dots are left out, but it is still ü."],
];

export const withoutTone = (reading: string) => reading.normalize("NFD").replace(/[\u0300\u0301\u0304\u030C]/g, "").normalize("NFC");

// zhuang, 4 → zhuàng: the mark goes on a or e, on the o of ou, or else on the last vowel
export function withTone(syllable: string, tone: number): string {
  const at = [/[ae]/, /o(?=u)/, /[iouü](?=[^iouü]*$)/].map((vowel) => syllable.search(vowel)).find((i) => i >= 0)!;
  return (syllable.slice(0, at + 1) + "\u0304\u0301\u030C\u0300"[tone - 1] + syllable.slice(at + 1)).normalize("NFC");
}

function place(syllable: string): [start: string, end: string] {
  if (ALONE[syllable]) return ["–", ALONE[syllable]];
  const start = STARTS.toSorted((a, b) => b.length - a.length).find((s) => syllable.startsWith(s)) ?? "–";
  const end = start === "–" ? syllable : syllable.slice(start.length);
  if (/^[jqx]$/.test(start)) return [start, end.replace(/^u/, "ü")];
  return [start, end === "i" && /^(?:[zcs]h?|r)$/.test(start) ? "-i" : end];
}

export function pinyinTables(): LetterTable[] {
  const parts = TONES.trim().split(/\s+/), tones = new Map(parts.flatMap((syllable, i) => (i % 2 ? [] : [[syllable, [...parts[i + 1]].map((word, t) => ({ word: word === "-" ? "" : word, sound: withTone(syllable, t + 1) }))]])));
  const cells = new Map(SYLLABLES.trim().split("\n").flatMap((line) => line.split(/; (?=\p{Script=Han} \S+ )/u)).map((item) => {
    const [, word, reading, meaning] = item.match(/^(\S) (\S+) (.+)$/u)!, letter = withoutTone(reading);
    return [place(letter).join(" "), { letter, sound: word, word, meaning: `${reading}, ${meaning}`, tones: tones.get(letter) }];
  }));
  return TABLES.map(([title, ends, about]) => {
    const columns = ends.split(" "), rows = STARTS.filter((s) => columns.some((e) => cells.has(`${s} ${e}`)));
    return { title, about, heads: { columns, rows }, letters: rows.flatMap((s) => columns.map((e) => cells.get(`${s} ${e}`) ?? null)) };
  });
}
