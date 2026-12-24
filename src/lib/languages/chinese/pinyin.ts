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

function place(syllable: string): [start: string, end: string] {
  if (ALONE[syllable]) return ["–", ALONE[syllable]];
  const start = STARTS.toSorted((a, b) => b.length - a.length).find((s) => syllable.startsWith(s)) ?? "–";
  const end = start === "–" ? syllable : syllable.slice(start.length);
  if (/^[jqx]$/.test(start)) return [start, end.replace(/^u/, "ü")];
  return [start, end === "i" && /^(?:[zcs]h?|r)$/.test(start) ? "-i" : end];
}

export function pinyinTables(): LetterTable[] {
  const cells = new Map(SYLLABLES.trim().split("\n").flatMap((line) => line.split(/; (?=\p{Script=Han} \S+ )/u)).map((item) => {
    const [, word, reading, meaning] = item.match(/^(\S) (\S+) (.+)$/u)!, letter = withoutTone(reading);
    return [place(letter).join(" "), { letter, sound: word, word, meaning: `${reading}, ${meaning}` }];
  }));
  return TABLES.map(([title, ends, about]) => {
    const columns = ends.split(" "), rows = STARTS.filter((s) => columns.some((e) => cells.has(`${s} ${e}`)));
    return { title, about, heads: { columns, rows }, letters: rows.flatMap((s) => columns.map((e) => cells.get(`${s} ${e}`) ?? null)) };
  });
}
