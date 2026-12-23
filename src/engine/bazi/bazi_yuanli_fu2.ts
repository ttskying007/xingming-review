/**
 * B2027 元理赋批二（三命通会卷十二·元理赋相停/晦火段五判据）
 * 语证①（@436897）：「酉破卯卯破午财官双美」——酉以卯为财午为煞财煞兼有
 * 语证②（@437020）：「享福五行归禄眉夀八字相停」——要归禄要相停不可死絶偏党
 * 语证③（@437073）：「晦火无光于稼穑」——土掩火光土赖木疎（p0 条文桶无判据，本批实装）
 * 语证④（@437080）：「盗木多困于丙丁」——木本生火火多则反盗气（p0 条文桶无判据）
 * 语证⑤（@437293）：「阳金得炼太过变革奔波隂木归垣失令终为身弱」——庚炼太过/乙归垣失令
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①酉卯午财煞——酉日+支并现卯午→财（卯）煞（午）兼有定性
 * ②归禄相停——日干禄支现任柱+四柱透干无官杀+身强（得令或印比≥2）→享福眉夀定性（与 guilu_ge「禄=时支」不同语境：本条任柱禄+相停）
 * ③晦火无光——火日+土≥2+无木透（土掩火光）→晦火无光定性
 * ④盗木困顿——木日+火≥2（火多反盗气）→盗木困顿定性
 * ⑤炼金漂木——庚日+火≥2+无土（得炼太过→变革奔波）或 乙日+亥现+失令（隂木归垣失令→身弱损夀）
 * 诚实不实装：①「必四正相破」（破法细则）②「不可死絶偏党」（偏党细法）③「火虚有熖金实无声」（虚/实评分）④「水盛则危火眀则灭」（甲乙/庚辛阴阳细分注解）⑤「辛金带水之金所以生子」（长生细注）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu2Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu2Report {
  hits: YuanliFu2Hit[];
  summary: string | null;
}

const Q1 = '酉破卯卯破午财官双美';
const Q2 = '享福五行归禄眉夀八字相停';
const Q3 = '晦火无光于稼穑';
const Q4 = '盗木多困于丙丁';
const Q5 = '阳金得炼太过变革奔波隂木归垣失令终为身弱';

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
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessYuanliFu2(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu2Report {
  const empty: YuanliFu2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const dw = WU[dayGan];
  const hits: YuanliFu2Hit[] = [];

  const seasonWang = (SEASON_WANG[dw] || []).includes(monthZhi) || (SEASON_WANG[SHENG[dw]] || []).includes(monthZhi);
  const yinBiCount = shiShens.filter((s) => s === '正印' || s === '偏印' || s === '比肩' || s === '劫财').length;
  const shenQiang = seasonWang || yinBiCount >= 2;

  const countGanWu = (w: string) => otherGans.filter((g) => WU[g] === w).length;
  const countZhiWu = (w: string) => zhis.filter((z) => ZHI_WU[z] === w).length;

  // ①酉卯午财煞兼有
  if (dayGan === '酉' || dw === '金') {
    if (dayGan === '辛' && zhiSet.has('卯') && zhiSet.has('午')) {
      hits.push({ rank: '酉卯午财煞', verdict: '酉破卯卯破午（卯为财午为煞）——财煞兼有财官双美定性', quote: Q1 });
    }
  }
  // ②归禄相停
  const luZhi = LU[dayGan];
  const hasLu = luZhi ? zhiSet.has(luZhi) : false;
  const hasGuanSha = shiShens.some((s) => s === '正官' || s === '七煞');
  if (hasLu && !hasGuanSha && shenQiang) {
    hits.push({ rank: '归禄相停', verdict: '五行归禄+八字相停（禄支现+透干无官杀+身强）——享福眉夀定性', quote: Q2 });
  }
  // ③晦火无光
  if (dw === '火') {
    const tu = countGanWu('土') + countZhiWu('土');
    const hasMuTou = ganSet.has('甲') || ganSet.has('乙');
    if (tu >= 2 && !hasMuTou) {
      hits.push({ rank: '晦火无光', verdict: `晦火无光于稼穑（土${tu}见掩火光+无木疎土）`, quote: Q3 });
    }
  }
  // ④盗木困顿
  if (dw === '木') {
    const huo = countGanWu('火') + countZhiWu('火');
    if (huo >= 2) {
      hits.push({ rank: '盗木困顿', verdict: `盗木多困于丙丁（火${huo}见反盗木气）`, quote: Q4 });
    }
  }
  // ⑤炼金漂木（阳金/隂木对举）
  if (dayGan === '庚') {
    const huo = countGanWu('火') + countZhiWu('火');
    const tu = countGanWu('土') + countZhiWu('土');
    if (huo >= 2 && tu === 0) {
      hits.push({ rank: '阳金炼过', verdict: '阳金得炼太过（火≥2 无土）——变革奔波定性', quote: Q5 });
    }
  }
  if (dayGan === '乙') {
    const shiRuo = !seasonWang && yinBiCount === 0;
    if (zhiSet.has('亥') && shiRuo) {
      hits.push({ rank: '隂木归垣', verdict: '隂木归垣失令（亥现+身弱）——终为身弱定性', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批二（定性注记不评总分）：酉卯午财煞/归禄相停/晦火无光/盗木困顿/炼金漂木';
  return { hits, summary };
}
