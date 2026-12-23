/**
 * B1993 明通赋·格局六篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第九段）
 * 语证①（@426900）：「羊刃极喜偏官削平祸乱」
 *   （注：此羊刃格也大抵羊刃忌财以刃破财财生煞煞尅身及刑冲三合六合喜煞制伏而煞自制者又作凶断）
 * 语证②（@427010）：「金神只宜制伏降肃奸雄」
 *   （注：此金神格也大抵金神不畏过制只忌破制与失制岁运同甲已日得此三时惟甲日得之为正）
 * 语证③（@427290）：「官库财库冲开则荣封爵禄塞闭则贫乏赀财」
 *   （注：此杂气财官格也如甲见丑为官库见辰为财库……要见冲刑破害以开局钥怕有星闭塞）
 * 语证④（@427440）：「伤官正官伤尽则独握权高半残则必遭蹇难」
 *   （注：此伤官格也半残言伤不尽）
 * 语证⑤（@427540）：「天地制合煞神不过不失而名利骤发」
 *   （注：或是食神制煞或是羊刃合煞但制合不宜太过如一煞二食二羊刃则过而失也）
 * 判据（四柱结构可计算项）：
 * ①羊刃喜偏官——日/月/时支=羊刃+七煞透干+无财星透（忌财生煞）
 * ②金神格——时柱=乙丑/己巳/癸酉（金神三时）+日干甲或己+制伏在位（火透即丙丁）
 * ③杂气财官冲开——月支=辰戌丑未（杂气）+月支被四柱他支冲（开局钥）+官或财藏月支
 * ④伤官伤尽——月支主气=伤官+四柱天干无正官（伤尽独握权高）
 * ⑤天地制合煞——七煞透干+食神制（食神透）或羊刃合（日支刃合煞支？按干：煞干与刃干支自合简化为食神制/刃在支）
 *   制合不过=食神数≤1（一煞二食则过而失）
 * 诚实不实装：①阳德阴贵/天罡地魁段（天月二德日贵/罡魁格——另批）；②金神「岁运同」岁运细法；
 * ③命例引证（丁巳丁未辛巳壬辰/乙卯丙子己卯丁卯）扩展；④财库闭塞「戊字僭之」逐干推演（简化为月支无冲即塞）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj6Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj6Report {
  hits: MingTongGj6Hit[];
  summary: string | null;
}

const Q1 = '羊刃极喜偏官削平祸乱';
const Q2 = '金神只宜制伏降肃奸雄';
const Q3 = '官库财库冲开则荣封爵禄塞闭则贫乏赀财';
const Q4 = '伤官正官伤尽则独握权高半残则必遭蹇难';
const Q5 = '天地制合煞神不过不失而名利骤发';

const CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 金神三时
const JIN_SHEN = new Set(['乙丑', '己巳', '癸酉']);
// 甲日库：丑=官库 辰=财库 未=本库 戌=食库（按日主五行推：官库=官星五行墓/财库=财星五行墓）
const MU: Record<string, string> = { 火: '戌', 土: '辰', 金: '丑', 水: '辰', 木: '未' };

function ss(dayGan: string, other: string): string {
  const dw = ZHU[dayGan];
  const ow = ZHU[other];
  const same = YY[dayGan] === YY[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  return same ? '比肩' : '劫财';
}

export function assessMingTongGeJu6(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj6Report {
  const empty: MingTongGj6Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj6Hit[] = [];

  // ①羊刃喜偏官：日/月/时支=羊刃+七煞透+无财星透
  const renZhi = YANGREN[dayGan];
  const renPos: string[] = [];
  if (zhis[1] === renZhi) renPos.push('月刃');
  if (zhis[2] === renZhi) renPos.push('日刃');
  if (zhis[3] === renZhi) renPos.push('时刃');
  if (renPos.length > 0 && has('七煞') && !has('正财') && !has('偏财')) {
    hits.push({
      rank: '羊刃喜偏官',
      verdict: `羊刃喜偏官——${renPos.join('')}${renZhi}羊刃+七煞透干制伏+无财星透（忌财生煞；削平祸乱）`,
      quote: Q1,
    });
  }

  // ②金神格：时柱=金神三时+日干甲/己+火制伏在位
  const shiZhu = gans[3] + zhis[3];
  const hasHuo = has('食神') || has('伤官') || ss(dayGan, gans[0]) === '七煞' && ZHU[gans[0]] === '火';
  if (JIN_SHEN.has(shiZhu) && (dayGan === '甲' || dayGan === '己')) {
    const zhiFu = has('七煞') || has('伤官') || has('食神');
    if (zhiFu) {
      hits.push({
        rank: '金神格',
        verdict: `金神格——时柱${shiZhu}金神三时+日干${dayGan}+制伏在位（不畏过制只忌破制失制；降肃奸雄）`,
        quote: Q2,
      });
    }
  }

  // ③杂气财官冲开：月支=辰戌丑未+月支被他支冲+官/财藏月支主气或中气
  const monthZhi = zhis[1];
  const isZaQi = ['辰', '戌', '丑', '未'].includes(monthZhi);
  if (isZaQi) {
    const monthChong = zhis.some((z, i) => i !== 1 && CHONG[z] === monthZhi);
    const monthMainSS = ss(dayGan, CANG[monthZhi]);
    const hasGuanCai = monthMainSS === '正官' || monthMainSS === '七煞' || monthMainSS === '正财' || monthMainSS === '偏财';
    if (monthChong && hasGuanCai) {
      hits.push({
        rank: '杂气财官冲开',
        verdict: `杂气财官冲开——月支${monthZhi}杂气藏${CANG[monthZhi]}（${monthMainSS}）+四柱有冲开局钥（荣封爵禄）`,
        quote: Q3,
      });
    }
  }

  // ④伤官伤尽：月支主气=伤官+四柱天干（年月时）无正官
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  if (monthSS === '伤官' && !has('正官')) {
    hits.push({
      rank: '伤官伤尽',
      verdict: `伤官伤尽——月令${zhis[1]}伤官格+四柱天干无正官（伤尽独握权高；半残则蹇难）`,
      quote: Q4,
    });
  }

  // ⑤天地制合煞：七煞透干+食神制在位+食神数≤1（不过）
  if (has('七煞')) {
    const shiShenCount = ssList.filter((s) => s === '食神').length;
    if (shiShenCount === 1) {
      hits.push({
        rank: '天地制合煞',
        verdict: `天地制合煞——七煞透干+食神制煞一食一煞不过不失（名利骤发；二食则过而失）`,
        quote: Q5,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局六篇（定性注记不评总分）：羊刃喜偏官/金神格/杂气财官冲开/伤官伤尽/天地制合煞';
  return { hits, summary };
}
