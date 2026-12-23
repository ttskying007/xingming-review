/**
 * 神峰通考·六亲说 限域实装（B1601）
 *
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L41-42「六亲说」：
 * - 「年上财官，主祖宗之荣显」「年看祖宗兴废事」——年宫临财官之地判祖宗荣显
 * - 「若岁月无财官，俱主根基浅薄，白手成家」——年宫坐比劫无财官判根基浅
 * - 「独月令官杀司权，俱主损伤兄弟……比肩乃兄弟之寿星，见官杀而克之」——月令官杀判损兄弟
 * - 「日通月气，比肩神旺，多主鸿雁成行……比肩太旺，亦主参商，盖缘兄弟多来劫财神也」
 * - 「偏财为父，比劫重重损父亲，正印为母……以官杀为子」
 * - 「若辰戌丑未四字全，此坐天地之四狱也，又安能生乎？若止犯二字，亦不畏也」
 *
 * 红线：仅实装原文明确判据域；孤鸾四日（乙巳/辛亥/戊申/甲寅）原文有
 * 反驳性辨析（辛亥坐下有财不作无郎断），判据链复杂且涉婚域 FP 风险，
 * 本轮不实装（登记候选池）。与 bazi_liuqin_deep（相对个体分析路线）职责
 * 不同不合并：本文件走结构化宫位判据路线，输出可审计语证引用。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine';

export interface LiuqinShenfengRule {
  domain: string;       // 判据域：年宫祖宗/月宫兄弟/父母星/子息四狱
  verdict: string;      // 结论短语（依原文）
  hit: boolean;
  reason: string;
  citation: string;     // 原文锚句
}

export interface LiuqinShenfengResult {
  rules: LiuqinShenfengRule[];
  citations: string[];
  ruleBasis: '神峰通考·六亲说';
}

const C_YEAR_WEALTH = '年上财官，主祖宗之荣显';
const C_YEAR_SHALLOW = '若岁月无财官，俱主根基浅薄，白手成家';
const C_MONTH_GUANSHA = '独月令官杀司权，俱主损伤兄弟';
const C_BIJIAN_WANG = '日通月气，比肩神旺，多主鸿雁成行';
const C_PARENT = '偏财为父，比劫重重损父亲，正印为母';
const C_FOUR_PRISONS = '若辰戌丑未四字全，此坐天地之四狱也';

const CAI = ['正财', '偏财'];
const GUAN = ['正官', '七杀'];
const BIJIE = ['比肩', '劫财'];

function cangganOf(chart: BaziChart, zhi: string): string[] {
  return (ZHI_CANG_GAN as Record<string, string[]>)[zhi] ?? [];
}

function shishenOf(dayGan: string, gan: string): string {
  return getTenGod(dayGan, gan);
}

export function assessLiuqinShenfeng(chart: BaziChart): LiuqinShenfengResult {
  const dayGan = chart.day.gan;
  const yearGan = chart.year.gan;
  const yearZhi = chart.year.zhi;
  const monthZhi = chart.month.zhi;
  const rules: LiuqinShenfengRule[] = [];

  // 1. 年宫祖宗：年干+年支藏干十神覆盖
  const yearShishen = [shishenOf(dayGan, yearGan), ...cangganOf(chart, yearZhi).map((g) => shishenOf(dayGan, g))];
  const yearHasCaiGuan = yearShishen.some((s) => CAI.includes(s) || GUAN.includes(s));
  const yearHasBijie = yearShishen.some((s) => BIJIE.includes(s));
  if (yearHasCaiGuan) {
    rules.push({ domain: '年宫祖宗', verdict: '祖宗荣显', hit: true, reason: '年宫临财官之地，坐禄马之乡', citation: C_YEAR_WEALTH });
  } else if (yearHasBijie) {
    rules.push({ domain: '年宫祖宗', verdict: '根基浅薄', hit: true, reason: '年宫坐比肩劫财，无财官之地，主白手成家', citation: C_YEAR_SHALLOW });
  }

  // 2. 月宫兄弟：月令本气（藏干主气=首位）十神
  const monthMain = cangganOf(chart, monthZhi)[0] ?? '';
  const monthShishen = monthMain ? shishenOf(dayGan, monthMain) : '';
  if (GUAN.includes(monthShishen)) {
    rules.push({ domain: '月宫兄弟', verdict: '损伤兄弟', hit: true, reason: '月令官杀司权，比肩为兄弟寿星，见官杀而克之', citation: C_MONTH_GUANSHA });
  } else if (BIJIE.includes(monthShishen)) {
    rules.push({ domain: '月宫兄弟', verdict: '鸿雁成行', hit: true, reason: '日通月气，比肩神旺，多主兄弟成行（若比肩太旺反主参商）', citation: C_BIJIAN_WANG });
  }

  // 3. 比劫重重损父：四柱地支藏干比劫计数
  const allCanggan = [chart.year, chart.month, chart.day, chart.hour]
    .flatMap((p) => cangganOf(chart, p.zhi).map((g) => shishenOf(dayGan, g)));
  const bijieCount = allCanggan.filter((s) => BIJIE.includes(s)).length;
  if (bijieCount >= 4) {
    rules.push({ domain: '父母星', verdict: '比劫重重损父', hit: true, reason: `地支藏干比劫共${bijieCount}见，偏财为父而被劫`, citation: C_PARENT });
  }

  // 4. 天地四狱：辰戌丑未四字全判；犯二字/三字不畏不判（原文明确）
  const prisons = ['辰', '戌', '丑', '未'];
  const fourPillars = [chart.year, chart.month, chart.day, chart.hour];
  const hits = prisons.filter((z) => fourPillars.some((p) => p.zhi === z));
  if (hits.length === 4) {
    rules.push({ domain: '子息四狱', verdict: '天地四狱', hit: true, reason: '辰戌丑未四字全，坐天地之四狱，难为子息', citation: C_FOUR_PRISONS });
  }

  return {
    rules,
    citations: rules.filter((r) => r.hit).map((r) => r.citation),
    ruleBasis: '神峰通考·六亲说',
  };
}
