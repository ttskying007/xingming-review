/**
 * B1961 憎爱赋·格破篇第 3 批（三命通会·憎爱赋 flat @400529 段）
 * 语证：「更若德神相扶定是推尊乡里贵禄拱位必然台省…福不福者吉处遭凶成不成者格局见破
 *   伤其格则伤福破其局则招祸譬若苗逢秋旱而冬廪空虚花被春霜而夏果无成智谋虽裕措用无成」
 * 判据：①德神相扶（贵人支≥2+印透扶身）②贵禄拱位（贵人+禄位在局）
 *   ③格局见破（正官透+伤官透——伤格伤福破局招祸）④苗逢秋旱（身弱+食伤全柱≥3——智谋虽裕措用无成）
 * 诚实不实装：天德/月德全表（待神煞批）；「台省扬名」程度量化；历史命例（郦生/范増等无柱可考）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZengAiGpHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZengAiGpReport {
  hits: ZengAiGpHit[];
  summary: string | null;
}

const GP_Q =
  '更若德神相扶定是推尊乡里贵禄拱位必然台省其所忧者福不福其所虑者成不成福不福者吉处遭凶成不成者格局见破伤其格则伤福破其局则招祸譬若苗逢秋旱而冬廪空虚花被春霜而夏果无成智谋虽裕措用无成';

const GP_TIANGUI: Record<string, string[]> = {
  甲: ['丑', '未'], 乙: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 戊: ['丑', '未'],
  己: ['子', '申'], 庚: ['丑', '未'], 辛: ['寅', '午'], 壬: ['卯', '巳'], 癸: ['卯', '巳'],
};
const GP_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const GP_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const GP_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const GP_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const GP_KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const GP_SHENGWO: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };

export function assessZengAiGepo(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): ZengAiGpReport {
  const empty: ZengAiGpReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = GP_ZHU[dayGan];
  const isYang = (g: string) => '甲丙戊庚壬'.includes(g);
  const tou = (gan: string) => gans.filter((g, i) => i !== 2 && g === gan).length;
  const cntZhu = (gan: string) => tou(gan) + zhis.filter((z) => GP_CANG[z] === gan).length;
  const shiShen = (gan: string): string => {
    const w = GP_ZHU[gan];
    const same = isYang(gan) === isYang(dayGan);
    if (w === dayWu) return same ? '比肩' : '劫财';
    if (GP_SHENG[dayWu] === w) return same ? '食神' : '伤官';
    if (GP_SHENG[w] === dayWu) return same ? '偏印' : '正印';
    if (GP_KE[dayWu] === w) return same ? '偏财' : '正财';
    return same ? '七煞' : '正官';
  };

  const hits: ZengAiGpHit[] = [];

  // 贵人/禄/身强弱基础量
  const guiSet = GP_TIANGUI[dayGan] || [];
  const guiCnt = zhis.filter((z) => guiSet.includes(z)).length;
  const luZhi = GP_LU[dayGan];
  const luIn = zhis.includes(luZhi);
  const hasRootWu = zhis.some((z) => GP_ZHU[GP_CANG[z]] === dayWu);
  const mw = GP_ZHU[GP_CANG[zhis[1]]];
  const monthShengWo = mw === GP_SHENGWO[dayWu] || mw === dayWu;
  const shenRuo = !hasRootWu && !monthShengWo;

  // 印透（正印/偏印透干）
  const yinTou = gans.some((g, i) => i !== 2 && (shiShen(g) === '正印' || shiShen(g) === '偏印'));

  // ①德神相扶：贵人支≥2 且印透扶身
  if (guiCnt >= 2 && yinTou) {
    hits.push({
      rank: '德神相扶',
      verdict: '德神相扶——天乙贵人两支在局又得印绶透干扶身，定是推尊乡里之贵',
      quote: GP_Q,
    });
  }

  // ②贵禄拱位：贵人支在局且禄位在局
  if (guiCnt >= 1 && luIn) {
    hits.push({
      rank: '贵禄拱位',
      verdict: '贵禄拱位——天乙贵人与禄位同拱于局，必然台省扬名',
      quote: GP_Q,
    });
  }

  // ③格局见破：正官透干而伤官同透（伤官见官——伤其格则伤福破其局则招祸）
  let guanTou = 0;
  let shangTou = 0;
  for (const g of gans) {
    if (g === dayGan) continue;
    const ss = shiShen(g);
    if (ss === '正官') guanTou++;
    if (ss === '伤官') shangTou++;
  }
  if (guanTou >= 1 && shangTou >= 1) {
    hits.push({
      rank: '格局见破',
      verdict: '格局见破——正官透干而伤官同透破格，伤其格则伤福破其局则招祸（吉处遭凶之象）',
      quote: GP_Q,
    });
  }

  // ④苗逢秋旱：身弱而食伤叠见泄气（智谋虽裕措用无成）
  let shiShangAll = 0;
  for (const g of gans) {
    if (g === dayGan) continue;
    const ss = shiShen(g);
    if (ss === '食神' || ss === '伤官') shiShangAll++;
  }
  for (const z of zhis) {
    const ss = shiShen(GP_CANG[z]);
    if (ss === '食神' || ss === '伤官') shiShangAll++;
  }
  if (shenRuo && shiShangAll >= 3) {
    hits.push({
      rank: '苗逢秋旱',
      verdict: '苗逢秋旱——身弱而食伤叠见泄气太过，智谋虽裕措用无成（冬廪空虚夏果无成之象）',
      quote: GP_Q,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '憎爱赋格破篇（定性注记不评总分）：德神相扶/贵禄拱位/格局见破/苗逢秋旱';
  return { hits, summary };
}
