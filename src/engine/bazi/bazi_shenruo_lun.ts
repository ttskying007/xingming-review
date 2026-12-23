/**
 * 神峰通考·身弱论 限域实装（B1608）
 *
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L1775-1782「身弱论」。
 * 60 日柱组合型判据：特定日干支（或干+条件）→ 五行条件 → 贵/贱/折/畏结论。
 * 条文层已在 bazi_p0_passages（语证引用），本文件将其结构化为可审计判据。
 *
 * 口径诚实化（developer_note）：
 * - 「无根」= 日干五行在地支藏干（四柱）中无同类五行藏干；
 * - 「多」= 该五行藏干/天干出现 ≥3 见；「全见」= ≥2 见；「三重见子」= 子≥3；
 * - 「运至北方」等大运域判据仅登记条件不判大运（限命局域，大运交互另批）。
 * 十神/五行判定复用 getTenGod 与既有五行映射单源（bazi_wuxing_utils 不引入，
 * 此处用 TG_WX 本地表——与 bazi_engine elementGan 口径一致的常数映射）。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine';

export interface ShenruoRule {
  id: string;            // 判据行标识（如『甲无根丑月』）
  hit: boolean;
  verdict: string;       // 原文结论
  reason: string;        // 条件命中详情（含口径标注）
  citation: string;      // 原文锚句
}

export interface ShenruoResult {
  rules: ShenruoRule[];
  citations: string[];
  ruleBasis: '神峰通考·身弱论';
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

function pillars(chart: BaziChart) {
  return [chart.year, chart.month, chart.day, chart.hour];
}

function cangganWuxingList(chart: BaziChart): string[] {
  const Z = ZHI_CANG_GAN as Record<string, string[]>;
  return pillars(chart).flatMap((p) => (Z[p.zhi] ?? []).map((g) => TG_WX[g]));
}

/** 无根：日干五行在四柱地支藏干中无同类 */
function wugen(chart: BaziChart): boolean {
  const wx = TG_WX[chart.day.gan];
  return !cangganWuxingList(chart).includes(wx);
}

/** 五行出现计数（天干+地支藏干） */
function wuxingCount(chart: BaziChart, wx: string): number {
  const ganCount = pillars(chart).filter((p) => TG_WX[p.gan] === wx).length;
  return ganCount + cangganWuxingList(chart).filter((x) => x === wx).length;
}

export function assessShenruoLun(chart: BaziChart): ShenruoResult {
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;
  const monthZhi = chart.month.zhi;
  const ganzhi = dayGan + dayZhi;
  const rules: ShenruoRule[] = [];
  const push = (id: string, hit: boolean, verdict: string, reason: string, citation: string) => {
    if (hit) rules.push({ id, hit, verdict, reason, citation });
  };

  // 甲/乙 木无根生丑月
  if ((dayGan === '甲' || dayGan === '乙') && monthZhi === '丑' && wugen(chart)) {
    const shuiDuo = wuxingCount(chart, '水') >= 3;
    const jinDuo = wuxingCount(chart, '金') >= 3;
    if (dayGan === '甲') {
      if (shuiDuo) push('甲无根丑月', true, '水多转贵', `甲无根生丑月，水${wuxingCount(chart, '水')}见（口径≥3）`, '阳木无根，生于丑月。水多转贵，金多则折');
      if (jinDuo) push('甲无根丑月', true, '金多则折', `甲无根生丑月，金${wuxingCount(chart, '金')}见（口径≥3）`, '阳木无根，生于丑月。水多转贵，金多则折');
    } else {
      if (jinDuo) push('乙无根丑月', true, '金多转贵', `乙无根生丑月，金${wuxingCount(chart, '金')}见（口径≥3）`, '乙木无根，生临丑月。金多转贵，火多则折');
      if (shuiDuo === false && wuxingCount(chart, '火') >= 3) push('乙无根丑月', true, '火多则折', `乙无根生丑月，火${wuxingCount(chart, '火')}见（口径≥3）`, '乙木无根，生临丑月。金多转贵，火多则折');
    }
  }

  // 丙火无根，子申全见
  if (dayGan === '丙' && wugen(chart) && ['子', '申'].every((z) => pillars(chart).some((p) => p.zhi === z))) {
    const wuZhiSheng = wuxingCount(chart, '木') === 0 && wuxingCount(chart, '土') === 0;
    if (wuZhiSheng) push('丙无根子申', true, '贫贱', '丙无根、子申全见，且局中无木生无土制（口径：木土 0 见）', '丙火无根，子申全见。无制无生，此身贫贱');
  }

  // 六甲坐申，三重见子（命局域：子≥3；「运至北方」大运域不判）
  if (dayGan === '甲' && dayZhi === '申' && wuxingCount(chart, '水') >= 3) {
    push('六甲坐申', true, '北方运须防（登记）', `甲坐申、子${wuxingCount(chart, '水')}见（口径≥3）；大运交互域不判，仅登记`, '六甲坐申，三重见子。运至北方，须防横死');
  }

  // 丙临申位，阳水大忌 / 有制身强
  if (ganzhi === '丙申') {
    const shuiCount = wuxingCount(chart, '水');
    if (shuiCount >= 3) push('丙临申位', true, '阳水大忌', `丙申日，水${shuiCount}见（口径≥3）`, '丙临申位，阳水大忌');
    if (wuxingCount(chart, '土') >= 2) push('丙临申位', true, '有制身强旺成名利', `丙申日，土（制）${wuxingCount(chart, '土')}见（口径≥2）`, '丙临申位，阳水大忌。有制身强，旺成名利');
  }

  // 己入亥宫（己亥日），怕逢阴木（乙）
  if (ganzhi === '己亥') {
    const youYinMu = pillars(chart).some((p) => p.gan === '乙') || (ZHI_CANG_GAN as Record<string, string[]>)[chart.month.zhi]?.includes('乙');
    if (youYinMu) push('己入亥宫', true, '怕逢阴木', '己亥日局中见乙（天干或月支藏干）', '己入亥宫，怕逢阴木');
    if (TG_WX[chart.month.gan] === '火') {
      push('己入亥宫', true, '月逢印生自然成福', '己亥日月干为火（印）', '己入亥宫，怕逢阴木。月逢印生，自然成福');
    }
  }

  // 丁酉阴柔不怕多水；比肩透露反忌
  if (ganzhi === '丁酉') {
    const biJian = pillars(chart).some((p) => p !== chart.day && p.gan === '丁');
    if (biJian) push('丁酉', true, '比肩透露格中反忌', '丁酉日他柱再见丁', '丁酉阴柔，不怕多水。比肩透露，格中反忌');
  }

  // 戊寅日主：露火成名，水来漂荡
  if (ganzhi === '戊寅') {
    if (wuxingCount(chart, '火') >= 2) push('戊寅', true, '露火成名', `戊寅日火${wuxingCount(chart, '火')}见（口径≥2）`, '戊寅日主，何愁杀旺。露火成名，水来漂荡');
    if (wuxingCount(chart, '水') >= 3) push('戊寅', true, '水来漂荡', `戊寅日水${wuxingCount(chart, '水')}见（口径≥3）`, '戊寅日主，何愁杀旺。露火成名，水来漂荡');
  }

  // 庚午日主：见土则贵，见水为嫌
  if (ganzhi === '庚午') {
    if (wuxingCount(chart, '土') >= 2) push('庚午', true, '见土则贵', `庚午日土${wuxingCount(chart, '土')}见（口径≥2）`, '庚午日主，支火炎炎，见土则贵，见水为嫌');
    if (wuxingCount(chart, '水') >= 2) push('庚午', true, '见水为嫌', `庚午日水${wuxingCount(chart, '水')}见（口径≥2）`, '庚午日主，支火炎炎，见土则贵，见水为嫌');
  }

  // 阴水无根火乡有贵 / 阳水无根火乡即畏（命局火旺域）
  if ((dayGan === '壬' || dayGan === '癸') && wugen(chart) && wuxingCount(chart, '火') >= 3) {
    push('水无根火乡', true, dayGan === '癸' ? '火乡有贵' : '火乡即畏', `${dayGan}无根、火${wuxingCount(chart, '火')}见（口径≥3）`, '阴水无根，火乡有贵。阳水无根，火乡即畏');
  }

  return { rules, citations: rules.map((r) => r.citation), ruleBasis: '神峰通考·身弱论' };
}
