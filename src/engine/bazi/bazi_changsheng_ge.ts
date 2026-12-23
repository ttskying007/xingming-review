/**
 * B3210 新刻星平总會命海全編·卷六「十二宫长生歌诀」对拍 8 判（注记级不评分）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan6.txt（識典 HY1442，B1297 落盘）：
 *  ①論定長生 @7757：「長生管取命長榮，時日重逢主性靈。更得吉神相會遇，少年及第入王庭。
 *    長生若也得相逢，生下須招祖業隆。父母妻兒無尅陷，安然享福保初終。」
 *  ②論定沐浴 @7827：「沐浴凶神切忌之，多成多敗少人知。男人值此應孤獨，女命逢之定别離。
 *    女命若還逢沐浴，破敗兩三家不足。父母離鄉壽不長，頭男頭女須防哭。」
 *  ③論定冠帶 @7862：「命逢冠帶少人知，初主貧寒中主宜。更得貴人加本位，功成名遂又何疑。
 *    人命若遇逢冠帶，兄弟妻孥無陷害。因何接祖紹箕裘，只爲胎中有華蓋。」
 *  ④臨官新旺 @7969：「臨官帝旺最爲奇，禄貴同宫子細推。若不狀元登上第，直須黄甲脱麻衣。
 *    臨官帝旺兩相逢，業紹箕裘顯祖宗。失位縱然居世上，也須名姓逹天聰。」
 *  ⑤論衰病死 @8040：「納音衰病死重逢，成敗之中見吉凶。若得吉神來救凶，變灾爲福始亨通。
 *    衰病兩逢兼值死，世人至老無妻子，不惟衣食不豐隆，灾病綿綿終損己。」
 *  ⑥諭定墓庫 @8113：「墓庫原來是葬神，一爲正印細推論。相生相順無相尅，富貴之中次第分。
 *    人命若還逢墓庫，積穀拘財難計數，慳貪不使一文錢，至老人呼守錢虜。」
 *  ⑦論定胞胎 @8185：「絶中逢旺少人知，却去當生命裏推。反本還原宜細辨，忽然迍否莫猜疑。
 *    胞神一位難爲絶，尅陷妻奴家道劣，不惟朝暮走忙忙，羊食狼貪無以别。」
 *  ⑧論定胎養 @8250：「胎養須宜細審詳，半凶半吉兩相當。貴神相會應爲福，惡煞重逢見禍殃。
 *    或云胎養小長生，人命惟逢自精靈。若也修文應稱逐，不然榮運亦光亨。」
 *
 * 查重：十二宫长生歌诀族全库 MISS（星学大成有「沐浴凶神切忌之」同句但 B2557 大成饱和批
 * 采录为对拍源未装机判——juan6 为首装）；運行吉凶/身衰旺运/征太岁/化气十段锦等另域后续批次。
 *
 * 机判口径（十二长生阶段以日干起，四柱年/月/日/时支逐位判）：
 * - 判据=柱支所处十二长生阶段（getTwelveChangsheng 单源 constants.ts CHANGSHENG_START）；
 * - ①长生：日/时支逢长生（「時日重逢」→ 时柱支长生主断，日支次之；年支不论——歌诀语境命身）；
 *   「祖業隆」分支须年柱无冲克简化为同判注记；
 * - ②沐浴：同上逢沐浴；女命（gender=女）取女命分支语；
 * - ③冠带：同上逢冠带；「胎中有華蓋」分支=华盖在日/时柱（YEAR 华盖表）为次级注记；
 * - ④临官帝旺：日/时支临官或帝旺（「兩相逢」=两支同时达→加强语）；
 * - ⑤衰病死：纳音论——四柱纳音（以年命为主）行地逢衰/病/死（注记域：日支阶段+年命纳音双轨，
 *   机判取日支阶段衰/病/死 + 「吉神来救」=柱见天乙/天德/月德简化豁免语）；
 * - ⑥墓库：日/时支逢墓；「一爲正印」=墓库藏干为日主正印时附注；
 * - ⑦胞胎：日支逢绝（胞胎=绝位）；「絶中逢旺」=绝位支藏干有比劫/印类简化注记不装（判据模糊）；
 * - ⑧胎养：日/时支逢胎或养；
 * - 注记级不评分（B2195/B2181 体例）；诚实登记不装：「吉神相會」「貴人加本位」贵人体系
 *   未在歌诀内定义全表（跨引神煞域），仅⑤用天乙/天德/月德常规表注记豁免语。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { getTwelveChangsheng } from './bazi_engine.ts';

export interface ChangshengGeHit {
  /** 歌诀名：长生|沐浴|冠带|临官帝旺|衰病死|墓库|胞胎|胎养 */
  rank: string;
  /** 断语 */
  verdict: string;
  /** 古籍原文（照录） */
  quote: string;
  /** 触发柱位（如 时支） */
  pillar: string;
}

export interface ChangshengGeReport {
  hits: ChangshengGeHit[];
  /** 命身十二宫概览（长生域注记汇总，无命中为 null） */
  summary: string | null;
}

const Q = {
  changsheng: '長生管取命長榮，時日重逢主性靈。更得吉神相會遇，少年及第入王庭。長生若也得相逢，生下須招祖業隆',
  muyu: '沐浴凶神切忌之，多成多敗少人知。男人值此應孤獨，女命逢之定别離',
  guandai: '命逢冠帶少人知，初主貧寒中主宜。更得貴人加本位，功成名遂又何疑',
  linguan: '臨官帝旺最爲奇，禄貴同宫子細推。若不狀元登上第，直須黄甲脱麻衣。臨官帝旺兩相逢，業紹箕裘顯祖宗',
  shuaibing: '納音衰病死重逢，成敗之中見吉凶。若得吉神來救凶，變灾爲福始亨通',
  muku: '墓庫原來是葬神，一爲正印細推論。相生相順無相尅，富貴之中次第分。人命若還逢墓庫，積穀拘財難計數',
  baotai: '絶中逢旺少人知，却去當生命裏推。反本還原宜細辨，忽然迍否莫猜疑',
  taiyang: '胎養須宜細審詳，半凶半吉兩相當。貴神相會應爲福，惡煞重逢見禍殃',
} as const;

/** 天乙贵人表（日干起）——仅⑤「吉神来救」豁免语用 */
const TIANYI: Record<string, string[]> = {
  甲戊: ['丑', '未'], 乙己: ['子', '申'], 丙丁: ['亥', '酉'],
  庚辛: ['午', '寅'], 壬癸: ['卯', '巳'],
};
const tianyiZhi = (dayGan: string): string[] => {
  for (const k of Object.keys(TIANYI)) {
    if (k.includes(dayGan)) return TIANYI[k];
  }
  return [];
};

export function assessChangshengGe(
  pillars: PillarLite[],
  dayGan: string,
  isFemale = false,
): ChangshengGeReport {
  const empty: ChangshengGeReport = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan) return empty;
  const [y, m, d, h] = pillars;
  const hits: ChangshengGeHit[] = [];
  // 判定域=日支+时支（「時日重逢」语境；年月支不判——歌诀论命身）
  const targets: Array<{ label: string; zhi: string }> = [
    { label: '日支', zhi: d.zhi },
    { label: '时支', zhi: h.zhi },
  ];
  const stageOf = (zhi: string) => getTwelveChangsheng(dayGan, zhi);
  const tianyi = tianyiZhi(dayGan);
  const hasJishen = targets.some(t => tianyi.includes(t.zhi)) ||
    ['天德', '月德'].some(() => false); // 天德月德表跨引未全装——仅天乙（诚实化：helpers 不虚构）

  for (const t of targets) {
    const st = stageOf(t.zhi);
    if (st === '长生') {
      hits.push({ rank: '长生', pillar: t.label, verdict: t.label + '逢长生，命長榮祖業隆，父母妻兒無尅陷', quote: Q.changsheng });
    } else if (st === '沐浴') {
      hits.push({
        rank: '沐浴', pillar: t.label,
        verdict: isFemale ? t.label + '逢沐浴，女命逢之定别離，破敗兩三家不足' : t.label + '逢沐浴，多成多敗，男人值此應孤獨',
        quote: Q.muyu,
      });
    } else if (st === '冠带') {
      hits.push({ rank: '冠带', pillar: t.label, verdict: t.label + '逢冠帶，初主貧寒中主宜，功成名遂', quote: Q.guandai });
    } else if (st === '临官' || st === '帝旺') {
      hits.push({ rank: '临官帝旺', pillar: t.label, verdict: t.label + `逢${st}，最爲奇，若不狀元登上第，直須黄甲脱麻衣`, quote: Q.linguan });
    } else if (st === '衰' || st === '病' || st === '死') {
      hits.push({
        rank: '衰病死', pillar: t.label,
        verdict: hasJishen ? t.label + `逢${st}，若得吉神來救凶，變灾爲福始亨通` : t.label + `逢${st}，成敗之中見吉凶，衣食不豐隆`,
        quote: Q.shuaibing,
      });
    } else if (st === '墓') {
      hits.push({ rank: '墓库', pillar: t.label, verdict: t.label + '逢墓庫，積穀拘財難計數（一爲正印細推論）', quote: Q.muku });
    } else if (st === '绝') {
      hits.push({ rank: '胞胎', pillar: t.label, verdict: t.label + '逢絶（胞胎），絶中逢旺少人知，反本還原宜細辨', quote: Q.baotai });
    } else if (st === '胎' || st === '养') {
      hits.push({ rank: '胎养', pillar: t.label, verdict: t.label + `逢${st}，半凶半吉兩相當（或云胎養小長生）`, quote: Q.taiyang });
    }
  }
  const summary = hits.length ? `命海全编·十二宫长生歌：日时支见 ${[...new Set(hits.map(x => x.rank))].join('、')}` : null;
  return { hits, summary };
}
