/**
 * B2025 元理赋批一（三命通会卷十二·元理赋煞刃篇+财煞印段五判据）
 * 语证①（@436512）：「权刃双显均停位至王侯刃煞轻重无制身为胥吏」
 * 语证②（@436640）：「生平富而且贵煞重身柔中途忽死或危运扶干旺」
 * 语证③（@436710）：「处身僧道之首用煞反轻受职谏之除偏官得地」
 * 语证④（@436790）：「大贵者用财而不用官当权者用煞而不用印印赖煞生官因财旺」
 * 语证⑤（@436887）：「食居先煞居后功名两全」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①煞刃两停——煞透+刃现+身煞两强（得令或印比≥2）→位至王侯定性（B2023 双显细分：两停=身强）
 * ②煞重身柔从煞——煞≥2 齐透+身弱（失令无印比）→从煞定性（身旺运反敌生祸注记）
 * ③身旺煞轻——煞透恰 1+身旺（得令或印比≥3）→僧道之首/清奇定性（与 pianguan_lun 专煞格语境不同：本条为身旺煞轻反为孤星）
 * ④财煞印权——财≥2+官透（财生官）或煞透+印透+无财坏印（煞生印）→当权定性
 * ⑤食先煞后——食神透于年/月柱+七煞透于日/时柱（他柱）→功名两全
 * 诚实不实装：①「中途忽死或危运扶干旺」（岁运细法）②「受职谏之除偏官得地」（台谏官职映射）③「印赖二句本上文四句」（注文互训）④「酉破卯」（残句待批二考）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu1Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu1Report {
  hits: YuanliFu1Hit[];
  summary: string | null;
}

const Q1 = '权刃双显均停位至王侯';
const Q2 = '生平富而且贵煞重身柔';
const Q3 = '处身僧道之首用煞反轻';
const Q4 = '当权者用煞而不用印印赖煞生官因财旺';
const Q5 = '食居先煞居后功名两全';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const ZHI_WU: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const SEASON_WANG: Record<string, string[]> = {
  木: ['寅', '卯', '辰', '亥'], 火: ['巳', '午', '未', '寅'], 金: ['申', '酉', '戌', '巳'], 水: ['亥', '子', '丑', '申'], 土: ['辰', '戌', '丑', '未', '寅', '巳', '申', '亥'],
};
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessYuanliFu1(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu1Report {
  const empty: YuanliFu1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const dw = WU[dayGan];
  const hits: YuanliFu1Hit[] = [];

  const seasonWang = (SEASON_WANG[dw] || []).includes(monthZhi) || (SEASON_WANG[SHENG[dw]] || []).includes(monthZhi);
  const yinBiCount = shiShens.filter((s) => s === '正印' || s === '偏印' || s === '比肩' || s === '劫财').length;
  const shenQiang = seasonWang || yinBiCount >= 2;
  const shenRuo = !seasonWang && yinBiCount === 0;

  const shaGans = otherGans.filter((g) => shiShen(dayGan, g) === '七煞');
  const shaCount = shaGans.length;
  const hasSha = shaCount >= 1;
  const renZhi = REN[dayGan];
  const hasRen = renZhi ? zhiSet.has(renZhi) : false;
  const hasShi = shiShens.includes('食神');
  const hasGuan = shiShens.includes('正官');
  const hasYin = shiShens.includes('正印') || shiShens.includes('偏印');
  const caiCount = shiShens.filter((s) => s === '正财' || s === '偏财').length;
  const caiGanIdx = otherGans.map((g, i) => ({ g, i })).filter((x) => shiShen(dayGan, x.g) === '正财' || shiShen(dayGan, x.g) === '偏财').map((x) => x.i);
  const hasCaiHuaiYin = caiGanIdx.some((ci) => {
    // 财坏印：财印同柱或财紧邻印（近似：财干与印干同现他柱且同位相邻）
    return hasYin && otherGans.some((g, gi) => (shiShen(dayGan, g) === '正印' || shiShen(dayGan, g) === '偏印') && Math.abs(gi - ci) <= 1);
  });

  // ①煞刃两停
  if (hasSha && hasRen && shenQiang) {
    hits.push({ rank: '煞刃两停', verdict: '权刃双显均停（煞透刃现+身煞两强）——位至王侯定性', quote: Q1 });
  }
  // ②煞重身柔从煞
  if (shaCount >= 2 && shenRuo) {
    hits.push({ rank: '煞重身柔', verdict: `煞重身柔（煞${shaCount}透+身弱）——从煞定性（忌身旺运相敌反生祸）`, quote: Q2 });
  }
  // ③身旺煞轻
  if (shaCount === 1 && shenQiang && !hasRen) {
    hits.push({ rank: '身旺煞轻', verdict: '身旺煞轻（七煞孤透+身旺）——用煞反轻僧道之首/清奇定性', quote: Q3 });
  }
  // ④财煞印权
  if ((caiCount >= 2 && hasGuan) || (hasSha && hasYin && !hasCaiHuaiYin)) {
    hits.push({ rank: '财煞印权', verdict: '用财生官或用煞生印（印赖煞生官因财旺）——当权定性', quote: Q4 });
  }
  // ⑤食先煞后
  const shiIdx = otherGans.map((g, i) => ({ g, i })).filter((x) => shiShen(dayGan, x.g) === '食神').map((x) => x.i);
  const shaIdx = otherGans.map((g, i) => ({ g, i })).filter((x) => shiShen(dayGan, x.g) === '七煞').map((x) => x.i);
  if (shiIdx.some((si) => shaIdx.some((ai) => si < ai))) {
    hits.push({ rank: '食先煞后', verdict: '食居先煞居后（食神透年月+七煞透日时）——功名两全', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批一（定性注记不评总分）：煞刃两停/煞重身柔/身旺煞轻/财煞印权/食先煞后';
  return { hits, summary };
}
