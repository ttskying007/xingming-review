/**
 * B1965 憎爱赋·运限篇第 5 批（三命通会·憎爱赋 flat @400918 段）
 * 语证：「少贵老贱初屯后亨葢由大运之衰旺以致富贵之变更格局纯而反杂惆怅残春运行老而得时
 *   优游晚景…枯槁之木纵逢春而不荣茂盛之标虽经霜而不败时日更亏年月定无下稍生时旺气朝元
 *   必有晚福…葢因四柱之旺衰所由大运之亨否」
 * 判据（四柱结构可计算项；大运流年交互沿例不实装）：
 * ①格局纯而反杂（惆怅残春）——正格透干清（月令建禄/正官透）而全局混煞或混伤（纯中带杂）
 * ②茂盛之标虽经霜而不败——身旺通根得令而官煞微（经霜不败之象）
 * ③时日更亏年月定无下稍——日时二柱皆无根气帮扶（晚运无倚）
 * ④生时旺气朝元必有晚福——时支藏干生我或同我且时干透印/比（晚福之象）
 * 诚实不实装：大运衰旺交互（岁运段沿例）；「货廕之子/畊钓之人」社会性叙述；「琢磨之玉」文喻。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZengAiYxHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZengAiYxReport {
  hits: ZengAiYxHit[];
  summary: string | null;
}

const YX_Q =
  '少贵老贱初屯后亨葢由大运之衰旺以致富贵之变更格局纯而反杂惆怅残春运行老而得时优游晚景枯槁之木纵逢春而不荣茂盛之标虽经霜而不败时日更亏年月定无下稍生时旺气朝元必有晚福葢因四柱之旺衰所由大运之亨否';

const YX_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const YX_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const YX_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE_WO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };

export function assessZengAiYunxian(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): ZengAiYxReport {
  const empty: ZengAiYxReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = YX_ZHU[dayGan];
  const isYang = (g: string) => '甲丙戊庚壬'.includes(g);
  const shiShen = (gan: string): string => {
    const w = YX_ZHU[gan];
    const same = isYang(gan) === isYang(dayGan);
    if (w === dayWu) return same ? '比肩' : '劫财';
    if (YX_SHENG[dayWu] === w) return same ? '食神' : '伤官';
    if (YX_SHENG[w] === dayWu) return same ? '偏印' : '正印';
    if (KE_WO[dayWu] === w) return same ? '七煞' : '正官';
    return same ? '偏财' : '正财';
  };

  const hits: ZengAiYxHit[] = [];

  // 身强弱基础量
  const hasRoot = zhis.some((z) => YX_ZHU[YX_CANG[z]] === dayWu);
  const mw = YX_ZHU[YX_CANG[zhis[1]]];
  // 月令生我：月支主气生日主（如水生木）或与日主同（得令比肩）
  const monthShengWo = YX_SHENG[mw] === dayWu || mw === dayWu;
  // 干上印比帮身：干生我（印）或与日主同五行（比劫）
  const shenWang = hasRoot && (monthShengWo || gans.some((g, i) => i !== 2 && (YX_SHENG[YX_ZHU[g]] === dayWu || YX_ZHU[g] === dayWu)));

  // 官煞伤透统计
  let guanTou = 0;
  let shaTou = 0;
  let shangTou = 0;
  for (const g of gans) {
    if (g === dayGan) continue;
    const ss = shiShen(g);
    if (ss === '正官') guanTou++;
    if (ss === '七煞') shaTou++;
    if (ss === '伤官') shangTou++;
  }

  // ①格局纯而反杂：官透（正格清）而混煞或混伤
  if (guanTou >= 1 && (shaTou >= 1 || shangTou >= 1)) {
    hits.push({
      rank: '格局纯而反杂',
      verdict: '格局纯而反杂——正官透干格局本清而混煞/伤官相杂，惆怅残春之象（清中带浊）',
      quote: YX_Q,
    });
  }

  // ②茂盛之标虽经霜而不败：身旺（通根+得令或生扶）而官煞透合计≤1
  if (shenWang && guanTou + shaTou <= 1) {
    hits.push({
      rank: '经霜不败',
      verdict: '茂盛之标虽经霜而不败——身旺通根而官煞微，经霜不败之象（晚景优游）',
      quote: YX_Q,
    });
  }

  // ③时日更亏年月定无下稍：日支+时支藏干均不帮扶（无同我/生我）
  const zhiBang = (z: string) => {
    const w = YX_ZHU[YX_CANG[z]];
    return w === dayWu || YX_SHENG[w] === dayWu;
  };
  if (!zhiBang(zhis[2]) && !zhiBang(zhis[3])) {
    hits.push({
      rank: '时日更亏',
      verdict: '时日更亏年月定无下稍——日支时支皆无根气帮扶，晚运无倚之象',
      quote: YX_Q,
    });
  }

  // ④生时旺气朝元必有晚福：时支藏干生我/同我 且（时干透印或比）
  const hourZhiBang = zhiBang(zhis[3]);
  const hourGanSame = gans[3] === dayGan;
  const hourGanYin = shiShen(gans[3]) === '正印' || shiShen(gans[3]) === '偏印';
  if (hourZhiBang && (hourGanSame || hourGanYin)) {
    hits.push({
      rank: '生时旺气',
      verdict: '生时旺气朝元必有晚福——时支藏干帮扶而时干透印/比，晚福之象',
      quote: YX_Q,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '憎爱赋运限篇（定性注记不评总分）：格局纯而反杂/经霜不败/时日更亏/生时旺气';
  return { hits, summary };
}
