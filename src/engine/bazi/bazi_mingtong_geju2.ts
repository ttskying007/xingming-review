/**
 * B1985 明通赋·格局二篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第五段）
 * 语证①（@424798）：「日禄归时没官星号青云得路」
 *   （注：此日归禄时格也……归禄一格只喜时上见之若月支重见名为建禄不富月单见时上却喜财食见官是别格论）
 * 语证②（@424880）：「月令七煞而煞身俱强当为黒头宰相」
 *   （注：此月令七煞格也大抵月令煞要身煞两强方主大贵若身强煞浅须财以生煞强身弱须印以助或羊刃合之皆为贵命）
 * 语证③（@425020）：「时上偏财而财命并旺须出白屋公卿」
 *   （注：此时上偏财格也只一位为吉见合不为福忌比肩兄弟争夺刑冲尅破）
 * 语证④（@425140）：「建禄坐禄或归禄遇财官印绶富贵长年」
 *   （注：建禄以月言坐禄以日言归禄以时言此建禄格本身健旺故独遇财则富独遇官则贵独遇印则秀）
 * 判据（四柱结构可计算项；岁运/羊刃合细法沿例不实装）：
 * ①日禄归时——时支=日主禄位+四柱天干无官星+月支≠禄位（月支重见为建禄不富）
 * ②月令七煞——月支藏主气=七煞+身强（通根或得令）+煞强（煞透干或煞得月令）
 * ③时上偏财——时干=偏财且仅一位+四柱无比肩劫财+时支不被刑冲
 * ④建禄坐禄归禄遇财官印——月/日/时支=禄位+财官印透干≥1
 * 诚实不实装：①「羊刃合之/印合与制星相攻」细法；②命例引证（癸卯乙卯巳巳乙丑等/丁亥己酉壬午辛亥）；
 * ③喜忌篇「时上偏财别宫忌见」补义；④三刃格（下一段另批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj2Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj2Report {
  hits: MingTongGj2Hit[];
  summary: string | null;
}

const Q1 = '日禄归时没官星号青云得路';
const Q2 = '月令七煞而煞身俱强当为黒头宰相';
const Q3 = '时上偏财而财命并旺须出白屋公卿';
const Q4 = '建禄坐禄或归禄遇财官印绶富贵长年';

const LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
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
const XING: Record<string, string> = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };

function ss(dayGan: string, other: string): string {
  const dw = ZHU[dayGan];
  const ow = ZHU[other];
  const same = YY[dayGan] === YY[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[ow] === dw) return same ? '七煞' : '正官'; // 克我
  if (KE[dw] === ow) return same ? '偏财' : '正财'; // 我克=财
  return same ? '比肩' : '劫财';
}

export function assessMingTongGeJu2(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj2Report {
  const empty: MingTongGj2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);

  const hits: MingTongGj2Hit[] = [];

  // ①日禄归时：时支=禄位+天干无官星+月支≠禄位
  const lu = LU[dayGan];
  const hasGuan = otherGans.some((g) => {
    const s = ss(dayGan, g);
    return s === '正官' || s === '七煞';
  });
  if (zhis[3] === lu && !hasGuan && zhis[1] !== lu) {
    hits.push({
      rank: '日禄归时',
      verdict: `日禄归时——时支${lu}即日主禄位+四柱天干无官星（青云得路；月支重见则为建禄不富）`,
      quote: Q1,
    });
  }

  // ②月令七煞：月支主气=七煞+身强+煞强（煞透干）
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  if (monthSS === '七煞') {
    const hasTongGen = zhis.some((z) => CANG[z] && ZHU[CANG[z]] === ZHU[dayGan]);
    const monthShengWo = SHENG[ZHU[CANG[zhis[1]]]] === ZHU[dayGan];
    const qiang = hasTongGen || monthShengWo;
    const shaTou = otherGans.some((g) => ss(dayGan, g) === '七煞');
    if (qiang && shaTou) {
      hits.push({
        rank: '月令七煞',
        verdict: `月令七煞——月支${zhis[1]}藏${CANG[zhis[1]]}七煞+身煞两强（煞透干；黒头宰相之格）`,
        quote: Q2,
      });
    }
  }

  // ③时上偏财：时干=偏财仅一位+无比劫+时支无刑冲
  const hourSS = ss(dayGan, gans[3]);
  // 时干偏财仅一位：别宫（年月干）不得再见偏财；pianCaiCount 统计年月干
  const pianCaiCount = gans.filter((g, i) => i < 2 && ss(dayGan, g) === '偏财').length;
  const hasBiJie = gans.some((g, i) => i !== 2 && (ss(dayGan, g) === '比肩' || ss(dayGan, g) === '劫财'));
  const hourZhiPo = zhis.some((z, i) => i !== 3 && (CHONG[z] === zhis[3] || XING[z] === zhis[3]));
  if (hourSS === '偏财' && pianCaiCount === 0 && !hasBiJie && !hourZhiPo) {
    hits.push({
      rank: '时上偏财',
      verdict: `时上偏财——时干${gans[3]}偏财仅一位+无比劫争夺+时支无刑冲（白屋公卿之格）`,
      quote: Q3,
    });
  }

  // ④建禄坐禄归禄遇财官印：月/日/时支=禄位+财官印透干≥1
  const luZhi = [zhis[1], zhis[2], zhis[3]].includes(lu) && zhis[1] === lu ? '建禄' : [zhis[1], zhis[2], zhis[3]].includes(lu) ? (zhis[2] === lu ? '坐禄' : '归禄') : null;
  if (luZhi) {
    const youFYJ = otherGans.some((g) => {
      const s = ss(dayGan, g);
      return s === '正官' || s === '七煞' || s === '正财' || s === '偏财' || s === '正印' || s === '偏印';
    });
    if (youFYJ) {
      hits.push({
        rank: luZhi + '遇财官印',
        verdict: `${luZhi}遇财官印——${luZhi === '建禄' ? '月支' : luZhi === '坐禄' ? '日支' : '时支'}${lu}禄位+财官印透干（独遇财则富独遇官则贵独遇印则秀）`,
        quote: Q4,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局二篇（定性注记不评总分）：日禄归时/月令七煞/时上偏财/建禄坐禄归禄遇财官印';
  return { hits, summary };
}
