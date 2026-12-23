/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 大限卦体系（大运卦→流年卦→流月卦三级）
 *
 * 大运卦推导规则（邵雍《皇极经世书》）：
 *   以本命卦为基础，每步大运变一爻
 *   第1步大运：本命卦初爻变
 *   第2步大运：本命卦二爻变
 *   ...依此类推
 *   第6步：本命卦上爻变
 *   第7步以后循环（六爻变完回到本卦的反卦，再继续变爻循环）
 *
 * 流年卦：在大运卦基础上，按年序变爻（年支序 % 6 + 1）
 * 流月卦：在流年卦基础上按月序变爻（复用 huangji_monthly 逻辑）
 */

import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';
import { analyzeTiyong, type TiyongAnalysis } from './huangji_tiyong.ts';
import {
  deriveChangedHexagram,
  deriveMultiChangedHexagram,
  deriveNatalGua,
  getDiZhiNumber,
  SHENG,
  KE,
  type BirthData,
} from './huangji_utils.ts';
import { calcSeasonalModifier } from './huangji_season';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

/** 大运卦流年细分 */
export interface DayunYearlyHexagram {
  age: number;               // 虚岁
  year: number;              // 公历年
  hexagram: string;          // 流年卦名
  hexagramNumber: number;    // 流年卦序
  score: number;             // 流年卦气分 0-100
  summary: string;           // 流年运势概要
}

/** 单步大运卦 */
export interface DayunHexagram {
  dayunIndex: number;        // 第几步大运（从1起）
  startAge: number;          // 起始虚岁
  endAge: number;            // 结束虚岁
  hexagram: string;          // 大运卦名
  hexagramNumber: number;    // 大运卦序
  element: string;           // 卦的五行
  score: number;             // 大运卦气分 0-100
  tiyongWithNatal: string;   // 与本命卦的体用关系
  tiyongScore: number;       // 体用评分
  analysis: string;          // 大运卦分析
  changingYao: number;       // 由本命卦所变之爻位（1-6）
  yearlyHexagrams: DayunYearlyHexagram[]; // 该大运下的流年卦
}

/** 大限卦完整体系 */
export interface DayunHexagramSystem {
  natalHexagram: string;     // 本命卦名
  natalHexagramData: HexagramData;
  dayunHexagrams: DayunHexagram[];
  overallTrend: string;      // 整体运势趋势
  totalDayun: number;        // 大运总步数
  averageScore: number;      // 全大运均分
  bestDayun: number;         // 最佳大运序号
  worstDayun: number;        // 最差大运序号
}

// BirthData 统一从 huangji_utils 导入

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

/** 每步大运的年数（默认10年一步） */
const DAYUN_YEAR_SPAN = 10;

// SHENG / KE 五行生克常量统一从 huangji_utils 导入

/** 大运卦运势等级文本 */
const DAYUN_SCORE_TEXTS: { min: number; text: string }[] = [
  { min: 80, text: '此步大运卦气昌隆，运势亨通，宜大展宏图、积极进取。' },
  { min: 65, text: '此步大运卦气平和偏旺，运势向好，宜稳中求进、把握机遇。' },
  { min: 50, text: '此步大运卦气中庸，运势平稳，宜守成巩固、蓄势待发。' },
  { min: 35, text: '此步大运卦气偏弱，运势低迷，宜韬光养晦、谨言慎行。' },
  { min: 0,  text: '此步大运卦气衰败，运势不利，宜退守自保、静待时变。' },
];

/** 流年卦运势概要模板 */
const YEARLY_SCORE_TEXTS: { min: number; text: string }[] = [
  { min: 80, text: '流年卦气旺盛，诸事顺遂，宜积极把握。' },
  { min: 65, text: '流年卦气偏旺，运势向好，宜顺势而为。' },
  { min: 50, text: '流年卦气平和，运势稳定，宜守成巩固。' },
  { min: 35, text: '流年卦气偏弱，运势低迷，宜韬光养晦。' },
  { min: 0,  text: '流年卦气衰弱，运势不利，诸事宜缓。' },
];

/** 大运整体趋势描述 */
const TREND_TEXTS: Record<string, string> = {
  rising: '整体大运呈上升趋势：前期积淀，后期发力，晚运昌隆。',
  declining: '整体大运呈下降趋势：前期顺遂，后期需防衰退，宜早做规划。',
  stable: '整体大运平稳均衡：各步大运起伏不大，一生运势安稳。',
  wave: '整体大运波动较大：吉凶交替，运势呈波浪形，宜因时制宜。',
  '先升后降': '整体大运先升后降：前半生顺遂，后半生需防衰退。',
  '先降后升': '整体大运先降后升：前半生多磨，后半生渐入佳境。',
};

// ═══════════════════════════════════════════
// 核心工具函数
// ═══════════════════════════════════════════

// deriveNatalGua / deriveChangedHexagram / deriveMultiChangedHexagram / getDiZhiNumber
// 统一从 huangji_utils 导入

/**
 * 计算时令修正（卦气与月令关系）
 */
// B3923：`calcSeasonalModifier` 已收敛到 `huangji_season.ts`（单一真源；本文件原有第二份实现）

/**
 * 推导大运卦
 * 规则：
 *   第1-6步：本命卦的第N爻变（N = 大运序号）
 *   第7步：本命卦的反卦（六爻全变）
 *   第8-13步：反卦的第N爻变（N = 大运序号 - 7）
 *   第14步：反卦的反卦 = 本卦（回归），循环往复
 *
 * @param natalHex 本命卦
 * @param dayunIndex 大运序号（从1起）
 */
function deriveDayunHexagram(natalHex: HexagramData, dayunIndex: number): {
  hex: HexagramData;
  changingYao: number;
  cyclePhase: string;
} {
  const cyclePos = ((dayunIndex - 1) % 12); // 0-11 循环

  if (cyclePos < 6) {
    // 前半周期：本命卦的第 (cyclePos+1) 爻变
    const changingYao = cyclePos + 1;
    const hex = deriveChangedHexagram(natalHex, changingYao);
    return { hex, changingYao, cyclePhase: '本卦变爻' };
  } else if (cyclePos === 6) {
    // 反卦（六爻全变）
    const hex = deriveMultiChangedHexagram(natalHex, [1, 2, 3, 4, 5, 6]);
    return { hex, changingYao: 0, cyclePhase: '反卦' };
  } else {
    // 后半周期：反卦的第 (cyclePos-6) 爻变
    const reversedHex = deriveMultiChangedHexagram(natalHex, [1, 2, 3, 4, 5, 6]);
    const changingYao = cyclePos - 6;
    const hex = deriveChangedHexagram(reversedHex, changingYao);
    return { hex, changingYao, cyclePhase: '反卦变爻' };
  }
}

/**
 * 推导流年卦
 * 在大运卦基础上，按年地支序变爻
 * 变爻位 = (年地支序号 % 6) + 1
 */
function deriveYearlyHexagram(dayunHex: HexagramData, year: number): HexagramData {
  const zhiNum = getDiZhiNumber(year);
  const changingYao = ((zhiNum - 1) % 6) + 1;
  return deriveChangedHexagram(dayunHex, changingYao);
}

/**
 * 计算流月卦（在大运流年卦基础上按月序变爻，复用月度逻辑）
 */
function deriveMonthlyHexagramForDayun(
  yearHex: HexagramData,
  month: number,
): HexagramData {
  const changingYao = ((month - 1) % 6) + 1;
  return deriveChangedHexagram(yearHex, changingYao);
}

/**
 * 生成大运分析文本
 */
function buildDayunAnalysis(
  dayunHex: HexagramData,
  natalHex: HexagramData,
  tiyong: TiyongAnalysis,
  score: number,
  dayunIndex: number,
  cyclePhase: string,
): string {
  const lines: string[] = [];
  const scoreBand = DAYUN_SCORE_TEXTS.find(b => score >= b.min) || DAYUN_SCORE_TEXTS[DAYUN_SCORE_TEXTS.length - 1];

  lines.push(`第${dayunIndex}步大运（${cyclePhase}）：卦为「${dayunHex.name}」`);
  lines.push(`上卦${dayunHex.upperTrigram}（${TRIGRAM_ELEMENT[dayunHex.upperTrigram]}），` +
    `下卦${dayunHex.lowerTrigram}（${TRIGRAM_ELEMENT[dayunHex.lowerTrigram]}）。`);
  lines.push(`卦气基础分${dayunHex.energy}，大运综合评分${score}分。`);
  lines.push(`与本命卦「${natalHex.name}」的体用关系为「${tiyong.relation}」：${tiyong.relationDesc}。`);
  lines.push(scoreBand.text);

  return lines.join('');
}

/**
 * 生成流年概要文本
 */
function buildYearlySummary(yearHex: HexagramData, score: number, age: number): string {
  const band = YEARLY_SCORE_TEXTS.find(b => score >= b.min) || YEARLY_SCORE_TEXTS[YEARLY_SCORE_TEXTS.length - 1];
  return `${age}岁（${yearHex.name}卦，${TRIGRAM_ELEMENT[yearHex.upperTrigram]}）：${band.text}`;
}

/**
 * 判定整体大运趋势
 */
function determineOverallTrend(dayunHexagrams: DayunHexagram[]): string {
  if (dayunHexagrams.length < 2) return TREND_TEXTS.stable;

  const scores = dayunHexagrams.map(d => d.score);
  const mid = Math.floor(scores.length / 2);
  const firstHalfAvg = scores.slice(0, mid).reduce((s, v) => s + v, 0) / mid;
  const secondHalfAvg = scores.slice(mid).reduce((s, v) => s + v, 0) / (scores.length - mid);

  // 计算标准差判断波动
  const mean = scores.reduce((s, v) => s + v, 0) / scores.length;
  const variance = scores.reduce((s, v) => s + (v - mean) ** 2, 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  if (stdDev > 18) return TREND_TEXTS.wave;

  const diff = secondHalfAvg - firstHalfAvg;
  if (diff > 10) return TREND_TEXTS.rising;
  if (diff < -10) return TREND_TEXTS.declining;

  // 检查先升后降 / 先降后升
  if (scores.length >= 4) {
    const q1 = scores.slice(0, Math.floor(scores.length / 4));
    const q2 = scores.slice(Math.floor(scores.length / 4), Math.floor(scores.length * 3 / 4));
    const q3 = scores.slice(Math.floor(scores.length * 3 / 4));
    const avgQ1 = q1.reduce((s, v) => s + v, 0) / q1.length;
    const avgQ2 = q2.reduce((s, v) => s + v, 0) / q2.length;
    const avgQ3 = q3.reduce((s, v) => s + v, 0) / q3.length;
    if (avgQ2 > avgQ1 + 5 && avgQ2 > avgQ3 + 5) return TREND_TEXTS['先升后降'];
    if (avgQ2 < avgQ1 - 5 && avgQ2 < avgQ3 - 5) return TREND_TEXTS['先降后升'];
  }

  return TREND_TEXTS.stable;
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 计算大限卦体系
 *
 * @param birthData 出生数据
 * @param totalDayun 大运总步数（默认8步，覆盖80年）
 * @returns DayunHexagramSystem 大限卦完整体系
 */
export function calculateDayunHexagramSystem(
  birthData: BirthData,
  totalDayun: number = 8,
): DayunHexagramSystem {
  const natalHex = deriveNatalGua(birthData);

  // 起运年龄：简化为出生年后第3年起运（虚岁3岁），
  // 更精确的可根据节气差计算，此处取通用值
  const startAgeBase = 3;
  const birthYear = birthData.year;

  const dayunHexagrams: DayunHexagram[] = [];

  for (let i = 1; i <= totalDayun; i++) {
    const startAge = startAgeBase + (i - 1) * DAYUN_YEAR_SPAN;
    const endAge = startAge + DAYUN_YEAR_SPAN - 1;
    const startYear = birthYear + startAge;
    const endYear = birthYear + endAge;

    // 推导大运卦
    const { hex: dayunHex, changingYao, cyclePhase } = deriveDayunHexagram(natalHex, i);

    // 体用分析（本命卦为体，大运卦为用）
    const tiyong = analyzeTiyong(natalHex.name, dayunHex.name);

    // 大运评分 = 卦气基础分 + 体用修正 + 时令修正
    // B3916：卦五行查不到 ⇒ 空串（`calcSeasonalModifier` 对空串返回 0，即"不作时令修正"）
    // 旧写法 `|| '土'` 会让未知卦按土气参与时令加减分（可能 +8 或 −4）
    const guaElement = TRIGRAM_ELEMENT[dayunHex.upperTrigram] ?? '';
    const seasonalMod = calcSeasonalModifier(guaElement, birthData.month);
    const tiyongMod = Math.round((tiyong.score - 50) * 0.2); // ±10范围
    const rawScore = dayunHex.energy + seasonalMod + tiyongMod;
    const score = Math.max(0, Math.min(100, rawScore));

    // 生成分析文本
    const analysis = buildDayunAnalysis(dayunHex, natalHex, tiyong, score, i, cyclePhase);

    // 推导该大运下的流年卦
    const yearlyHexagrams: DayunYearlyHexagram[] = [];
    for (let year = startYear; year <= endYear; year++) {
      const age = year - birthYear;
      const yearHex = deriveYearlyHexagram(dayunHex, year);

      // 流年评分 = 流年卦气分 + 时令修正 + 体用修正
      const yearSeasonalMod = calcSeasonalModifier(
        TRIGRAM_ELEMENT[yearHex.upperTrigram] ?? '',
        birthData.month,
      );
      const yearTiyong = analyzeTiyong(natalHex.name, yearHex.name);
      const yearTiyongMod = Math.round((yearTiyong.score - 50) * 0.1);
      const yearRawScore = yearHex.energy + yearSeasonalMod + yearTiyongMod;
      const yearScore = Math.max(0, Math.min(100, yearRawScore));

      yearlyHexagrams.push({
        age,
        year,
        hexagram: yearHex.name,
        hexagramNumber: yearHex.number,
        score: yearScore,
        summary: buildYearlySummary(yearHex, yearScore, age),
      });
    }

    dayunHexagrams.push({
      dayunIndex: i,
      startAge,
      endAge,
      hexagram: dayunHex.name,
      hexagramNumber: dayunHex.number,
      element: guaElement,
      score,
      tiyongWithNatal: `${tiyong.relation}（${tiyong.relationDesc}）`,
      tiyongScore: tiyong.score,
      analysis,
      changingYao,
      yearlyHexagrams,
    });
  }

  // 整体趋势
  const overallTrend = determineOverallTrend(dayunHexagrams);

  // 统计
  const allScores = dayunHexagrams.map(d => d.score);
  const averageScore = Math.round(allScores.reduce((s, v) => s + v, 0) / allScores.length);
  const bestDayun = dayunHexagrams.reduce((best, d) => d.score > best.score ? d : best, dayunHexagrams[0]).dayunIndex;
  const worstDayun = dayunHexagrams.reduce((worst, d) => d.score < worst.score ? d : worst, dayunHexagrams[0]).dayunIndex;

  return {
    natalHexagram: natalHex.name,
    natalHexagramData: natalHex,
    dayunHexagrams,
    overallTrend,
    totalDayun,
    averageScore,
    bestDayun,
    worstDayun,
  };
}

/**
 * 快捷方法：获取指定年龄所在的大运卦
 */
export function getDayunHexagramAtAge(
  birthData: BirthData,
  age: number,
  totalDayun: number = 8,
): DayunHexagram | undefined {
  const system = calculateDayunHexagramSystem(birthData, totalDayun);
  return system.dayunHexagrams.find(d => age >= d.startAge && age <= d.endAge);
}

/**
 * 快捷方法：获取指定年份的大运卦+流年卦+流月卦
 */
export function getFullHexagramChain(
  birthData: BirthData,
  targetYear: number,
  totalDayun: number = 8,
): {
  dayun: DayunHexagram | undefined;
  yearly: DayunYearlyHexagram | undefined;
  monthly: { month: number; hexagram: string; score: number }[];
} {
  const system = calculateDayunHexagramSystem(birthData, totalDayun);
  const age = targetYear - birthData.year;
  const dayun = system.dayunHexagrams.find(d => age >= d.startAge && age <= d.endAge);
  const yearly = dayun?.yearlyHexagrams.find(y => y.year === targetYear);

  // 流月卦
  const monthly: { month: number; hexagram: string; score: number }[] = [];
  if (dayun) {
    const dayunHex = HEXAGRAM_MAP[dayun.hexagram] || HEXAGRAMS[0];
    const yearHex = yearly
      ? (HEXAGRAM_MAP[yearly.hexagram] || deriveYearlyHexagram(dayunHex, targetYear))
      : deriveYearlyHexagram(dayunHex, targetYear);

    for (let m = 1; m <= 12; m++) {
      const monthHex = deriveMonthlyHexagramForDayun(yearHex, m);
      const seasonalMod = calcSeasonalModifier(
        TRIGRAM_ELEMENT[monthHex.upperTrigram] ?? '', m,
      );
      const monthRaw = monthHex.energy + seasonalMod;
      const monthScore = Math.max(0, Math.min(100, monthRaw));
      monthly.push({ month: m, hexagram: monthHex.name, score: monthScore });
    }
  }

  return { dayun, yearly, monthly };
}
