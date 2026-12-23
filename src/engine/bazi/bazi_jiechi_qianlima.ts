/**
 * B1619 神峰通考·捷驰千里马赋（L2944-2951）限域实装
 *
 * 模式：日干组 × 季月 → 透干喜/忌 + 五行计数条件域（水多/火盛/金多/土重）。
 * 大运域判据（火值水多贵逢木运/土逢木旺荣入火乡）仅登记不判（红线：运程域另行批）。
 * 五行计数口径：四柱天干+地支藏干全计数（同 B1608 wuxingCount 先例），≥2 视为「多/重」。
 * 原文权威：docs/gj/txt/shenfeng_tongkao.txt L2946-2951。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN } from './bazi_engine';

export interface JiechiRule {
  id: string;
  hit: boolean;
  polarity: '喜' | '忌';
  verdict: string;
  reason: string;
  citation: string;
}

export interface JiechiResult {
  rules: JiechiRule[];
  citations: string[];
  ruleBasis: '神峰通考·捷驰千里马赋';
  coverageNote: string;
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

/** 季月：地支三会组 */
const SEASONS: Record<string, string[]> = {
  春: ['寅', '卯', '辰'],
  夏: ['巳', '午', '未'],
  秋: ['申', '酉', '戌'],
  冬: ['亥', '子', '丑'],
};

interface RDef {
  id: string;
  dayGans: string[];
  season?: keyof typeof SEASONS;
  months?: string[];
  expectGans?: string[];   // 喜：透干（天干含任一）
  avoidGans?: string[];    // 忌：透干
  condWX?: string;         // 条件域：该五行计数≥2
  condRequire?: boolean;   // true=须满足条件域才判；false=条件域满足才判（默认 true=无条件也判）
  verdict: string;
  citation: string;
}

const RULES: RDef[] = [
  { id: '丙丁冬月贵戊己', dayGans: ['丙', '丁'], season: '冬', expectGans: ['戊', '己'], verdict: '丙丁生於冬月，贵於戊己当头', citation: 'L2947' },
  { id: '庚辛夏妙壬癸', dayGans: ['庚', '辛'], season: '夏', expectGans: ['壬', '癸'], verdict: '庚辛出於夏间，妙乎壬癸得所', citation: 'L2947' },
  { id: '甲乙秋妙玄武', dayGans: ['甲', '乙'], season: '秋', expectGans: ['壬', '癸'], verdict: '甲乙秋生妙玄武（水）', citation: 'L2947' },
  { id: '庚辛夏贵勾陈', dayGans: ['庚', '辛'], season: '夏', expectGans: ['戊', '己'], verdict: '庚辛夏长贵勾陈（土）', citation: 'L2947' },
  { id: '丁卯水多憎北', dayGans: ['丁'], months: ['卯'], condWX: '水', expectGans: ['己'], verdict: '丁卯水多憎北地，逢己反作贵推', citation: 'L2947' },
  { id: '庚寅火盛怕东南', dayGans: ['庚'], months: ['寅'], condWX: '火', expectGans: ['戊'], verdict: '庚寅火盛怕东南，遇戊翻为荣断', citation: 'L2947' },
  { id: '甲乙秋透丙丁', dayGans: ['甲', '乙'], season: '秋', expectGans: ['丙', '丁'], verdict: '秋生甲乙透丙丁，莫作伤看', citation: 'L2947' },
  { id: '戊己夏透庚辛', dayGans: ['戊', '己'], season: '夏', expectGans: ['庚', '辛'], verdict: '夏荣戊己露庚辛，当为贵论', citation: 'L2947' },
  { id: '庚逢子重水', dayGans: ['庚'], months: ['子'], condWX: '水', expectGans: ['丙', '丁'], verdict: '庚逢子重水金寒，最宜炎照', citation: 'L2947' },
  { id: '戊遇酉多金', dayGans: ['戊'], months: ['酉'], condWX: '金', expectGans: ['丙', '丁'], verdict: '戊遇酉多金脱局，偏爱荧煌（火）', citation: 'L2947' },
  { id: '金生秋土重', dayGans: ['庚', '辛'], season: '秋', avoidGans: ['戊', '己'], condWX: '土', verdict: '金生秋月土重重，贫无寸铁', citation: 'L2948' },
  { id: '火长夏金叠', dayGans: ['丙', '丁'], season: '夏', expectGans: ['庚', '辛'], condWX: '金', verdict: '火长夏天金叠叠，富有千钟', citation: 'L2948' },
  { id: '甲乙夏土厚', dayGans: ['甲', '乙'], season: '夏', expectGans: ['戊', '己'], condWX: '土', verdict: '甲乙夏荣土气厚，功名半许足田庄', citation: 'L2948' },
  { id: '丙丁冬水清', dayGans: ['丙', '丁'], season: '冬', expectGans: ['壬', '癸'], condWX: '水', verdict: '丙丁冬旺水源清，爵禄双全荣锦绣', citation: 'L2948' },
];

function countWx(chart: BaziChart, wx: string): number {
  let n = 0;
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  for (const p of pillars) {
    if (!p) continue;
    if (TG_WX[p.gan] === wx) n++;
    for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) {
      if (TG_WX[cg] === wx) n++;
    }
  }
  return n;
}

export function assessJiechiQianlima(chart: BaziChart): JiechiResult {
  const rules: JiechiRule[] = [];
  const citations: string[] = [];
  const dayGan = chart.day?.gan ?? '';
  const monthZhi = chart.month?.zhi ?? '';
  const tgans = [chart.year?.gan, chart.month?.gan, chart.hour?.gan].filter(Boolean) as string[];
  for (const def of RULES) {
    if (!def.dayGans.includes(dayGan)) continue;
    const seasonMonths = def.season ? SEASONS[def.season] : undefined;
    if (seasonMonths && !seasonMonths.includes(monthZhi)) continue;
    if (def.months && !def.months.includes(monthZhi)) continue;
    // 条件域：五行计数≥2 才判（水多/火盛/金叠/土重）
    if (def.condWX && countWx(chart, def.condWX) < 2) continue;
    const expectHit = def.expectGans?.some((g) => tgans.includes(g)) ?? false;
    const avoidHit = def.avoidGans?.some((g) => tgans.includes(g)) ?? false;
    const polarity: '喜' | '忌' = avoidHit ? '忌' : '喜';
    const hit = avoidHit ? true : expectHit;
    const hitDetail = avoidHit
      ? `忌干透出（${def.avoidGans!.filter((g) => tgans.includes(g)).join('/')}）`
      : expectHit
        ? `喜干透出（${def.expectGans!.filter((g) => tgans.includes(g)).join('/')}）`
        : '喜干未透，登记不判';
    rules.push({
      id: def.id,
      hit,
      polarity,
      verdict: def.verdict,
      reason: `${dayGan}日${monthZhi}月${def.condWX ? `，${def.condWX}五行计数${countWx(chart, def.condWX)}（≥2 判多/重）` : ''}，${hitDetail}`,
      citation: `${def.citation} ${def.verdict}`,
    });
    citations.push(def.citation);
  }
  return {
    rules,
    citations: [...new Set(citations)],
    ruleBasis: '神峰通考·捷驰千里马赋',
    coverageNote: '限域实装 14 条（季月×日干×透干+五行计数条件域）；大运域 2 条（火值水多贵逢木运/土逢木旺荣入火乡）登记不判；壬趋艮甲趋乾/辛朝阳乙鼠贵为格局域不实装',
  };
}
