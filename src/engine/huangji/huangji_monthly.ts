/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 月度运势（值月卦推算）
 *
 * 值月卦推算规则（邵雍原法）：
 *   以值年卦为基础，按月序变爻
 *   正月 = 值年卦初爻变
 *   二月 = 值年卦二爻变
 *   ...
 *   六月 = 值年卦上爻变
 *   七月至十二月 = 循环（七月=初爻，八月=二爻...）
 *
 * 月度评分 = 卦气基础分 + 时令修正 + 与本命卦体用关系修正
 */

import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';
import { analyzeTiyong, type TiyongAnalysis } from './huangji_tiyong.ts';
import { FANGYUAN_60 } from './huangji_engine.ts';
import {
  deriveChangedHexagram,
  deriveNatalGua,
  SHENG,
  KE,
  type BirthData,
} from './huangji_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface MonthlyHexagram {
  month: number;           // 1-12
  monthName: string;       // 正月/二月...
  hexagram: string;        // 值月卦名
  hexagramNumber: number;
  changingYao: number;     // 变爻（1-6）
  score: number;           // 月度卦气分 0-100
  interpretation: string;  // 月度运势解读
  domains: {
    career: string;        // 事业
    wealth: string;        // 财运
    marriage: string;      // 婚姻/感情
    health: string;        // 健康
  };
  tiyongRelation: string;  // 与本命卦的体用关系
  tiyongScore: number;     // 体用评分
  hexagramData: HexagramData; // 卦完整数据
}

export interface YearlyHexagramCalendar {
  year: number;            // 年份
  yearHexagram: string;    // 值年卦名
  yearHexagramData: HexagramData;
  months: MonthlyHexagram[]; // 12个月
  overallTrend: 'rising' | 'stable' | 'declining' | 'mixed';
  bestMonths: number[];    // 最佳月份（1-12）
  worstMonths: number[];   // 最差月份（1-12）
  averageScore: number;    // 年均分
  trendAnalysis: string;   // 趋势分析文字
}

// BirthData 统一从 huangji_utils 导入

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

/** 月份中文名 */
const MONTH_NAMES: Record<number, string> = {
  1: '正月', 2: '二月', 3: '三月', 4: '四月',
  5: '五月', 6: '六月', 7: '七月', 8: '八月',
  9: '九月', 10: '十月', 11: '冬月', 12: '腊月',
};

/** 月份对应的地支（月建） */
const MONTH_DIZHI: Record<number, string> = {
  1: '寅', 2: '卯', 3: '辰', 4: '巳',
  5: '午', 6: '未', 7: '申', 8: '酉',
  9: '戌', 10: '亥', 11: '子', 12: '丑',
};

/** 月建五行 */
const DIZHI_ELEMENT: Record<string, string> = {
  '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金',
  '戌': '土', '亥': '水', '子': '水', '丑': '土',
};

// SHENG / KE 五行生克常量统一从 huangji_utils 导入

/** 爻位吉凶倾向（变爻时的断辞方向） */
const YAO_POSITION_TEXTS: Record<number, {
  general: string;
  career: string;
  wealth: string;
  marriage: string;
  health: string;
}> = {
  1: {
    general: '初爻变，根基有动，事物起始阶段出现变数，宜审慎开局。',
    career: '事业起步遇变，宜稳扎稳打，不宜贸然扩张。',
    wealth: '财源根基松动，投资宜保守，忌大额支出。',
    marriage: '感情基础受考验，需增进沟通，防误解积累。',
    health: '下肢或脏腑根基需关注，宜固本培元。',
  },
  2: {
    general: '二爻变，内卦中位动，家宅或内部事务有变，宜守中道。',
    career: '职场内部关系波动，宜协调同僚，守正不偏。',
    wealth: '家宅财运起伏，不动产交易需谨慎。',
    marriage: '家庭内部矛盾浮现，宜包容体谅，化解积怨。',
    health: '脾胃或消化系统需关注，饮食宜节制。',
  },
  3: {
    general: '三爻变，内外卦交界处动，进退两难之际，宜三思而行。',
    career: '事业面临抉择关口，进退须谨慎，忌冲动决策。',
    wealth: '财运处于转折点，前半年与后半年走势不同。',
    marriage: '感情处于磨合期，争吵后能否和好取决于态度。',
    health: '腰腹或躯干中段需注意，防意外跌扑。',
  },
  4: {
    general: '四爻变，近君之位动，高层人事或重要关系有变，宜小心应对。',
    career: '上级或重要合作方出现变数，宜灵活应变。',
    wealth: '投资环境生变，需及时调整策略，防被套牢。',
    marriage: '外部干扰感情，社交圈变化影响关系，需守心。',
    health: '胸肺或呼吸系统需关注，防外感风寒。',
  },
  5: {
    general: '五爻变，君位动（至尊之位），事物核心出现重大变化，影响深远。',
    career: '事业核心发生转变，领导层变动或战略调整，宜顺势而为。',
    wealth: '主要财源渠道发生变化，新机遇与风险并存。',
    marriage: '感情主导地位转变，角色互换或权力重新分配。',
    health: '心脏或头部需关注，精神压力影响健康。',
  },
  6: {
    general: '上爻变，事物至极而变，物极必反，宜韬光养晦防过亢。',
    career: '事业至极转衰，功成身退或高位风险加大，宜收敛。',
    wealth: '财运见顶回落，获利了结为宜，忌贪婪加仓。',
    marriage: '感情达到极限，或大喜或大悲，需平常心对待。',
    health: '头部或精神层面需关注，防过劳伤神，宜休养。',
  },
};

/** 月度运势等级文字映射 */
const SCORE_BAND_TEXTS: { min: number; text: string }[] = [
  { min: 80, text: '本月卦气旺盛，运势昌隆，诸事顺遂，宜积极进取把握机遇。' },
  { min: 65, text: '本月卦气平和偏旺，运势向好，宜稳步推进，顺势而行。' },
  { min: 50, text: '本月卦气中庸，运势平稳，无大起落，宜守成巩固。' },
  { min: 35, text: '本月卦气偏弱，运势低迷，宜韬光养晦，静待时机。' },
  { min: 0,  text: '本月卦气衰败，运势不利，诸事宜缓，谨言慎行防祸患。' },
];

// ═══════════════════════════════════════════
// 核心算法
// ═══════════════════════════════════════════

/**
 * 推导值年卦（使用方圆图60卦序查找表，与 huangji_engine.deriveAnnualHexagram 一致）
 */
function deriveYearHexagram(targetYear: number): HexagramData {
  const cycleYear = ((targetYear - 1984) % 60 + 60) % 60;
  const guaName = FANGYUAN_60[cycleYear];
  return HEXAGRAM_MAP[guaName] || HEXAGRAMS[0];
}

// deriveChangedHexagram / deriveNatalGua 统一从 huangji_utils 导入

/**
 * 计算时令修正（卦气与月令关系）
 */
function calcMonthlySeasonalModifier(guaElement: string, month: number): number {
  /**
   * B3865：同 `huangji_dayun` —— 月份越界或地支/五行缺表时**不得**兜底成「丑/土」后参与比较
   * （旧行为：越界 ⇒ 土 ⇒ 与土卦判「同气」+8）。现在越界/缺表返回 0。
   */
  const monthDz = MONTH_DIZHI[month];
  if (!monthDz) return 0;
  const monthElement = DIZHI_ELEMENT[monthDz];
  if (!monthElement) return 0;

  if (guaElement === monthElement) return 8;
  if (SHENG[monthElement] === guaElement) return 4;
  if (KE[monthElement] === guaElement) return -4;
  if (KE[guaElement] === monthElement) return -2;
  return 0;
}

/**
 * 生成月度解读文本
 */
function buildMonthlyInterpretation(
  month: number,
  monthHex: HexagramData,
  yearHex: HexagramData,
  changingYao: number,
  tiyong: TiyongAnalysis | null,
  score: number,
): { interpretation: string; domains: MonthlyHexagram['domains'] } {
  const yaoText = YAO_POSITION_TEXTS[changingYao] || YAO_POSITION_TEXTS[1];
  const scoreBand = SCORE_BAND_TEXTS.find(b => score >= b.min) || SCORE_BAND_TEXTS[SCORE_BAND_TEXTS.length - 1];

  const tiyongNote = tiyong
    ? `与本命卦${tiyong.tiGua}的体用关系为「${tiyong.relation}」：${tiyong.relationDesc}。`
    : '（无本命卦数据）';

  const interpretation =
    `${MONTH_NAMES[month]}（${MONTH_DIZHI[month]}月）值月卦为「${monthHex.name}」` +
    `（${TRIGRAM_ELEMENT[monthHex.upperTrigram]}），` +
    `由值年卦「${yearHex.name}」${changingYao}爻变而来。` +
    `${yaoText.general} ${scoreBand.text} ${tiyongNote}`;

  const domains: MonthlyHexagram['domains'] = {
    career: yaoText.career,
    wealth: yaoText.wealth,
    marriage: yaoText.marriage,
    health: yaoText.health,
  };

  return { interpretation, domains };
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 计算指定年份的12个月值月卦
 *
 * @deprecated 正统皇极用6个值月卦（每卦管两月），请改用 calculateSixMonthlyHexagrams
 */
export function calculateMonthlyHexagrams(
  year: number,
  birthData: BirthData,
): YearlyHexagramCalendar {
  const yearHex = deriveYearHexagram(year);
  const natalGua = deriveNatalGua(birthData);

  const months: MonthlyHexagram[] = [];

  for (let m = 1; m <= 12; m++) {
    const changingYao = ((m - 1) % 6) + 1;
    const monthHex = deriveChangedHexagram(yearHex, changingYao);

    // B3963：卦五行查不到 ⇒ 空串（calcMonthlySeasonalModifier 对空串返回 0，不再按土气与月令论生克）
    const guaElement = TRIGRAM_ELEMENT[monthHex.upperTrigram] ?? '';
    const seasonalMod = calcMonthlySeasonalModifier(guaElement, m);

    const tiyong = analyzeTiyong(natalGua.name, monthHex.name);
    const tiyongMod = Math.round((tiyong.score - 50) * 0.15);

    const rawScore = monthHex.energy + seasonalMod + tiyongMod;
    const score = Math.max(0, Math.min(100, rawScore));

    const { interpretation, domains } = buildMonthlyInterpretation(
      m, monthHex, yearHex, changingYao, tiyong, score,
    );

    months.push({
      month: m,
      monthName: MONTH_NAMES[m],
      hexagram: monthHex.name,
      hexagramNumber: monthHex.number,
      changingYao,
      score,
      interpretation,
      domains,
      tiyongRelation: `${tiyong.relation}（${tiyong.relationDesc}）`,
      tiyongScore: tiyong.score,
      hexagramData: monthHex,
    });
  }

  const averageScore = Math.round(
    months.reduce((sum, m) => sum + m.score, 0) / months.length,
  );

  const sorted = [...months].sort((a, b) => b.score - a.score);
  const bestMonths = sorted.filter(m => m.score >= sorted[0].score - 3).map(m => m.month);
  const worstMonths = sorted.filter(m => m.score <= sorted[sorted.length - 1].score + 3).map(m => m.month);

  const firstHalfAvg = months.slice(0, 6).reduce((s, m) => s + m.score, 0) / 6;
  const secondHalfAvg = months.slice(6).reduce((s, m) => s + m.score, 0) / 6;
  const halfDiff = secondHalfAvg - firstHalfAvg;

  let overallTrend: YearlyHexagramCalendar['overallTrend'];
  let trendAnalysis: string;

  if (halfDiff > 8) {
    overallTrend = 'rising';
    trendAnalysis = `本年卦气呈上升趋势：上半年均值${Math.round(firstHalfAvg)}分，下半年均值${Math.round(secondHalfAvg)}分，后程发力，宜厚积薄发。`;
  } else if (halfDiff < -8) {
    overallTrend = 'declining';
    trendAnalysis = `本年卦气呈下降趋势：上半年均值${Math.round(firstHalfAvg)}分，下半年均值${Math.round(secondHalfAvg)}分，前半年宜积极把握，后期转守。`;
  } else if (Math.abs(halfDiff) <= 3) {
    overallTrend = 'stable';
    trendAnalysis = `本年卦气平稳：上半年均值${Math.round(firstHalfAvg)}分，下半年均值${Math.round(secondHalfAvg)}分，全年运势均衡，宜守成稳进。`;
  } else {
    overallTrend = 'mixed';
    trendAnalysis = `本年卦气波动不定：上半年均值${Math.round(firstHalfAvg)}分，下半年均值${Math.round(secondHalfAvg)}分，吉凶参半，宜因时制宜。`;
  }

  return {
    year, yearHexagram: yearHex.name, yearHexagramData: yearHex,
    months, overallTrend, bestMonths, worstMonths, averageScore, trendAnalysis,
  };
}

/** 快捷方法：获取指定年月的值月卦 */
export function getMonthlyHexagram(year: number, month: number): MonthlyHexagram {
  const calendar = calculateMonthlyHexagrams(year, { year, month, day: 1, hour: 12 });
  return calendar.months[(month - 1) % 12];
}

/** 批量计算多年月度卦历 */
export function calculateMultiYearMonthly(
  startYear: number, endYear: number, birthData: BirthData,
): YearlyHexagramCalendar[] {
  const results: YearlyHexagramCalendar[] = [];
  for (let y = startYear; y <= endYear; y++) {
    results.push(calculateMonthlyHexagrams(y, birthData));
  }
  return results;
}

// ═══════════════════════════════════════════
// 正统皇极6个值月卦（每卦管两个月，从冬至起）
// ═══════════════════════════════════════════

/** 6个值月卦对应的节气对（从冬至起） */
const SOLAR_TERM_PAIRS: { monthPair: string; startSolarTerm: string; endSolarTerm: string }[] = [
  { monthPair: '冬至-立春', startSolarTerm: '冬至', endSolarTerm: '立春' },
  { monthPair: '立春-清明', startSolarTerm: '立春', endSolarTerm: '清明' },
  { monthPair: '清明-芒种', startSolarTerm: '清明', endSolarTerm: '芒种' },
  { monthPair: '芒种-立秋', startSolarTerm: '芒种', endSolarTerm: '立秋' },
  { monthPair: '立秋-寒露', startSolarTerm: '立秋', endSolarTerm: '寒露' },
  { monthPair: '寒露-大雪', startSolarTerm: '寒露', endSolarTerm: '大雪' },
];

export interface MonthlyHexagramFixed {
  monthPair: string;
  startSolarTerm: string;
  endSolarTerm: string;
  hexagram: string;
  hexagramNumber: number;
  changingYao: number;
  score: number;
  interpretation: string;
  hexagramData: HexagramData;
}

export interface SixMonthlyResult {
  year: number;
  yearHexagram: string;
  yearHexagramData: HexagramData;
  months: MonthlyHexagramFixed[];
  averageScore: number;
}

/**
 * 计算正统皇极6个值月卦
 * 规则：一年6个值月卦，每卦管两个月，从冬至起。
 */
export function calculateSixMonthlyHexagrams(
  year: number, birthData: BirthData,
): SixMonthlyResult {
  const yearHex = deriveYearHexagram(year);
  const natalGua = deriveNatalGua(birthData);
  const months: MonthlyHexagramFixed[] = [];

  for (let i = 0; i < 6; i++) {
    const changingYao = i + 1;
    const monthHex = deriveChangedHexagram(yearHex, changingYao);

    const tiyong = analyzeTiyong(natalGua.name, monthHex.name);
    const tiyongMod = Math.round((tiyong.score - 50) * 0.15);
    const rawScore = monthHex.energy + tiyongMod;
    const score = Math.max(0, Math.min(100, rawScore));

    const termPair = SOLAR_TERM_PAIRS[i];
    const scoreBand = SCORE_BAND_TEXTS.find(b => score >= b.min) || SCORE_BAND_TEXTS[SCORE_BAND_TEXTS.length - 1];
    const yaoText = YAO_POSITION_TEXTS[changingYao] || YAO_POSITION_TEXTS[1];

    const interpretation =
      `${termPair.monthPair}（${termPair.startSolarTerm}至${termPair.endSolarTerm}）值月卦为「${monthHex.name}」` +
      `（${TRIGRAM_ELEMENT[monthHex.upperTrigram]}），` +
      `由值年卦「${yearHex.name}」${changingYao}爻变而来。` +
      `${yaoText.general} ${scoreBand.text}` +
      ` 与本命卦${natalGua.name}体用关系为「${tiyong.relation}」。`;

    months.push({
      monthPair: termPair.monthPair,
      startSolarTerm: termPair.startSolarTerm,
      endSolarTerm: termPair.endSolarTerm,
      hexagram: monthHex.name,
      hexagramNumber: monthHex.number,
      changingYao,
      score,
      interpretation,
      hexagramData: monthHex,
    });
  }

  const averageScore = Math.round(
    months.reduce((sum, m) => sum + m.score, 0) / months.length,
  );

  return { year, yearHexagram: yearHex.name, yearHexagramData: yearHex, months, averageScore };
}
