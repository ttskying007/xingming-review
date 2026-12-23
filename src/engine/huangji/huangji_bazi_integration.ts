/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 皇极与八字结合
 *
 * 将皇极经世的卦象体系与子平八字的用神/评分体系交叉比对，
 * 产出双系统一致性评估与综合运势判断。
 *
 * 核心对照维度：
 *   1. 值年卦五行 vs 八字用神 → 五行匹配分析
 *   2. 卦气分 vs 八字大运/流年分 → 评分一致性分析
 *   3. 综合判断 → 融合两系统得出最终运势评估
 */

import type { HuangjiResult } from './huangji_engine.ts';
import type { BaziScoring, DayunScore } from '../bazi/bazi_scoring.ts';
import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export type ElementMatchType = '相生' | '相克' | '比和' | '无关';
export type ScoreCorrelationType = '一致' | '相反' | '无关';

export interface HuangjiBaziIntegration {
  // 值年卦五行 vs 八字用神
  hexagramName: string;         // 值年卦名
  hexagramElement: string;      // 卦的五行属性
  baziYongShen: string;         // 八字用神（五行）
  baziJiShen: string;           // 八字忌神（五行）
  elementMatch: ElementMatchType;
  matchAnalysis: string;        // 匹配分析文字
  matchScore: number;           // 匹配评分 0-100

  // 卦气分 vs 八字大运流年分
  hexagramScore: number;        // 皇极卦气分（0-100）
  baziDayunScore: number;       // 八字大运分（0-100）
  baziLiunianScore: number;     // 八字流年分（0-100）
  baziTotalScore: number;       // 八字总评分（0-100）
  scoreCorrelation: ScoreCorrelationType;
  correlationAnalysis: string;

  // 综合判断
  overallFortune: string;       // 综合运势文字
  overallScore: number;         // 综合评分（0-100；B3975：缺分量时为按可用分量归一化的值）
  /** B3975：两系统分数是否都可用；false ⇒ overallScore 不是完整评级 */
  dataSufficient?: boolean;
  /** B3975：缺失的分项名称（如「皇极卦气分」） */
  missingSignals?: string[];
  confidence: number;           // 两系统一致性（0-1）
  advice: string;               // 综合建议

  // 详细分析
  details: {
    hexagramTrend: string;      // 卦象趋势
    baziTrend: string;          // 八字趋势
    synergyPoints: string[];    // 两系统共鸣点
    conflictPoints: string[];   // 两系统冲突点
  };
}

/** 传入的八字数据（简化接口，避免强依赖完整BaziChart） */
export interface BaziIntegrationInput {
  dayunScores?: DayunScore[];   // 大运评分数组
  baziScoring?: BaziScoring;    // 五维评分结果
  currentAge?: number;          // 当前年龄（用于定位大运/流年）
  targetYear?: number;          // 目标年份
}

// ═══════════════════════════════════════════
// 五行关系常量
// ═══════════════════════════════════════════

/** 五行相生：A生B */
const SHENG: Record<string, string> = {
  '金': '水', '水': '木', '木': '火', '火': '土', '土': '金',
};

/** 五行相克：A克B */
const KE: Record<string, string> = {
  '金': '木', '木': '土', '土': '水', '水': '火', '火': '金',
};

/** 五行被生：B生A */
const BEI_SHENG: Record<string, string> = {
  '金': '土', '水': '金', '木': '水', '火': '木', '土': '火',
};

// ═══════════════════════════════════════════
// 核心算法
// ═══════════════════════════════════════════

/**
 * 判定卦五行与用神五行的关系
 */
function determineElementMatch(
  hexElement: string,
  yongShen: string,
  jiShen: string,
): { match: ElementMatchType; score: number; analysis: string } {
  if (!hexElement || !yongShen) {
    return { match: '无关', score: 50, analysis: '数据不完整，无法判定五行匹配关系。' };
  }

  // 卦五行 == 用神五行 → 比和（最佳匹配）
  if (hexElement === yongShen) {
    return {
      match: '比和',
      score: 85,
      analysis:
        `值年卦五行「${hexElement}」与八字用神「${yongShen}」相同（比和），` +
        `卦气与用神方向完全一致，两系统高度契合，运势得双重加持。`,
    };
  }

  // 卦五行生用神 → 卦助用神（相生，佳）
  if (SHENG[hexElement] === yongShen) {
    return {
      match: '相生',
      score: 78,
      analysis:
        `值年卦五行「${hexElement}」生八字用神「${yongShen}」，` +
        `卦气生扶用神，皇极经世体系对八字喜用形成助力，运势相辅相成。`,
    };
  }

  // 用神生卦五行 → 用神泄气到卦（弱相生）
  if (BEI_SHENG[hexElement] === yongShen) {
    return {
      match: '相生',
      score: 65,
      analysis:
        `八字用神「${yongShen}」生值年卦五行「${hexElement}」，` +
        `用神之气流向卦象，八字对皇极有滋养但卦象消耗用神力量，需防精力分散。`,
    };
  }

  // 卦五行克用神 → 不利
  if (KE[hexElement] === yongShen) {
    return {
      match: '相克',
      score: 30,
      analysis:
        `值年卦五行「${hexElement}」克八字用神「${yongShen}」，` +
        `卦气压制用神，皇极卦象与八字喜用方向矛盾，两系统信号冲突，需格外谨慎。`,
    };
  }

  // 用神克卦五行 → 弱克
  if (KE[yongShen] === hexElement) {
    return {
      match: '相克',
      score: 40,
      analysis:
        `八字用神「${yongShen}」克值年卦五行「${hexElement}」，` +
        `用神力量能制约卦气偏性，八字系统对卦象有调控能力，但消耗用神力量。`,
    };
  }

  // 卦五行 == 忌神 → 间接相克
  if (hexElement === jiShen) {
    return {
      match: '相克',
      score: 25,
      analysis:
        `值年卦五行「${hexElement}」恰好为八字忌神「${jiShen}」，` +
        `卦气助长忌神力量，皇极卦象与八字忌讳方向一致，为两系统双重不利信号。`,
    };
  }

  return {
    match: '无关',
    score: 50,
    analysis:
      `值年卦五行「${hexElement}」与八字用神「${yongShen}」无明显生克关系，` +
      `两系统在五行层面各行其道，互不干扰，以各自评分独立参考。`,
  };
}

/**
 * 判定卦气分与八字分的趋势一致性
 */
function determineScoreCorrelation(
  hexScore: number,
  baziScore: number,
): { correlation: ScoreCorrelationType; analysis: string } {
  const hexDirection = hexScore >= 60 ? 'positive' : hexScore <= 40 ? 'negative' : 'neutral';
  const baziDirection = baziScore >= 60 ? 'positive' : baziScore <= 40 ? 'negative' : 'neutral';

  if (hexDirection === 'neutral' || baziDirection === 'neutral') {
    return {
      correlation: '无关',
      analysis:
        `皇极卦气分${hexScore}与八字综合分${baziScore}中至少一方处于中性区间（40-60），` +
        `趋势方向不明确，两系统未形成明确的共振或对冲信号。`,
    };
  }

  if (hexDirection === baziDirection) {
    return {
      correlation: '一致',
      analysis:
        `皇极卦气分${hexScore}与八字综合分${baziScore}趋势方向一致（同${hexDirection === 'positive' ? '吉' : '凶'}），` +
        `两系统交叉验证通过，结论可信度高。` +
        (hexDirection === 'positive'
          ? '双系统同向为吉，可增强信心积极行动。'
          : '双系统同向为凶，需加倍谨慎，宜守不宜攻。'),
    };
  }

  return {
    correlation: '相反',
    analysis:
      `皇极卦气分${hexScore}与八字综合分${baziScore}趋势方向相反，` +
      `两系统发出矛盾信号。此时宜以八字为体、卦象为用，` +
      `八字侧重命局根本，卦象反映天时变化，需综合权衡后审慎决策。`,
  };
}

/**
 * 提取当前大运评分
 */
function extractDayunScore(dayunScores: DayunScore[] | undefined, age: number): number {
  if (!dayunScores || dayunScores.length === 0) return 50;
  const current = dayunScores.find(d => age >= d.startAge && age <= d.endAge);
  return current ? current.score : dayunScores[dayunScores.length - 1]?.score ?? 50;
}

/**
 * 提取当前流年评分（大运内对应年份的 yearlyScore）
 */
function extractLiunianScore(
  dayunScores: DayunScore[] | undefined,
  age: number,
  targetYear: number,
): number {
  // B3977：无数据 ⇒ -1（哨兵），不再给 50。50 会被下游当“中性分”参与一致性/共鸣判断，
  // 而“这一年没算过”和“这一年平平”是两件事（B3900 三态口径）
  if (!dayunScores || dayunScores.length === 0) return -1;
  const current = dayunScores.find(d => age >= d.startAge && age <= d.endAge);
  if (!current || !current.yearlyScores || current.yearlyScores.length === 0) return -1;

  // 流年在大运中的位置
  const yearInDayun = targetYear - (current.startAge ? 0 : 0); // 需要 startYear
  // 简化：使用 age 在 startAge-endAge 中的偏移
  const idx = age - current.startAge;
  const safeIdx = Math.max(0, Math.min(idx, current.yearlyScores.length - 1));
  return current.yearlyScores[safeIdx] ?? -1;
}

/**
 * 生成综合建议
 */
function generateAdvice(
  match: ElementMatchType,
  matchScore: number,
  correlation: ScoreCorrelationType,
  overallScore: number,
  confidence: number,
): string {
  const parts: string[] = [];

  // 基于一致性
  if (confidence >= 0.7) {
    parts.push('两系统高度一致，结论可信度高。');
  } else if (confidence >= 0.4) {
    parts.push('两系统存在一定分歧，需综合判断。');
  } else {
    parts.push('两系统信号冲突明显，建议以八字命局为主、卦象天时为辅进行决策。');
  }

  // 基于综合评分
  if (overallScore >= 75) {
    parts.push('综合运势昌隆，宜积极进取、拓展事业、把握机遇。');
  } else if (overallScore >= 60) {
    parts.push('综合运势向好，宜稳步推进、顺势而为、适度进取。');
  } else if (overallScore >= 45) {
    parts.push('综合运势平淡，宜守成巩固、静待时机、不宜冒进。');
  } else {
    parts.push('综合运势低迷，宜韬光养晦、谨言慎行、防范风险。');
  }

  // 基于五行匹配
  if (match === '相克' && matchScore < 35) {
    parts.push('卦象五行与用神相克，特别注意健康与财务安全，避免重大决策。');
  }

  return parts.join(' ');
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 整合皇极经世与八字评分
 *
 * @param huangjiResult 皇极经世排算结果
 * @param baziInput 八字评分与运势数据
 * @returns HuangjiBaziIntegration 综合整合分析
 */
export function integrateHuangjiAndBazi(
  huangjiResult: HuangjiResult,
  baziInput: BaziIntegrationInput,
): HuangjiBaziIntegration {
  const { baziScoring, dayunScores, currentAge, targetYear } = baziInput;

  // ── 提取皇极数据 ──
  const hexName = huangjiResult.annualGua;
  // B3975：值年卦名查不到 ⇒ 显式报错（旧写法 `|| HEXAGRAMS[0]` 会把任何未知卦当成乾为天，
  // 而卦五行（金）会直接参与“用神匹配”与综合分 —— B3968 同族）
  const hexData = HEXAGRAM_MAP[hexName];
  if (!hexData) {
    throw new Error(`皇极·八字融合失败：值年卦「${String(hexName)}」不在六十四卦表内`);
  }
  // B3916：`hexData.element` 与卦五行都查不到 ⇒ 空串（下游 `determineElementMatch` 会返回"数据不完整，无法判定"+50）
  const hexElement = hexData.element ?? TRIGRAM_ELEMENT[hexData.upperTrigram] ?? '';
  // B3975：皇极卦气分缺失 ⇒ 不再按 50 凑（50 会进 overallScore 的 35% 权重，再落“平稳/大吉”等级）。
  // 改为「记录缺失 + 只用可用分量归一化」，并在 overallFortune 里明示不作综合评级。
  const hexScoreRaw = huangjiResult.finalScore ?? huangjiResult.score;
  const hexScoreResolved = typeof hexScoreRaw === 'number' && Number.isFinite(hexScoreRaw);
  const hexScore = hexScoreResolved ? (hexScoreRaw as number) : 0;

  // ── 提取八字数据 ──
  const yongShen = baziScoring?.xiElements?.[0] || '';
  const jiShen = baziScoring?.jiElements?.[0] || '';
  const age = currentAge ?? 30;
  const year = targetYear ?? new Date().getFullYear();
  const dayunScore = extractDayunScore(dayunScores ?? baziScoring?.dayunScores, age);
  const liunianScore = extractLiunianScore(dayunScores ?? baziScoring?.dayunScores, age, year);
  const liunianScoreResolved = liunianScore >= 0;
  const baziTotalRaw = baziScoring?.score;
  const baziTotalResolved = typeof baziTotalRaw === 'number' && Number.isFinite(baziTotalRaw);
  const baziTotal = baziTotalResolved ? (baziTotalRaw as number) : 0;

  // ── 五行匹配分析 ──
  const matchResult = determineElementMatch(hexElement, yongShen, jiShen);

  // ── 评分一致性分析 ──
  const correlationResult = determineScoreCorrelation(hexScore, baziTotal);

  // ── 综合评分计算 ──
  // 权重：皇极卦气35% + 八字总评35% + 五行匹配15% + 一致性修正15%
  const consistencyBonus = correlationResult.correlation === '一致' ? 10
    : correlationResult.correlation === '相反' ? -10 : 0;

  // B3975：只用**已解析**的分量，并按其权重和重新归一化（不再让缺失项以 50 的“中性分”占位）
  const parts = [
    { w: 0.35, v: hexScoreResolved ? hexScore : null },
    { w: 0.35, v: baziTotalResolved ? baziTotal : null },
    { w: 0.15, v: matchResult.score },
    { w: 0.15, v: 50 + consistencyBonus },
  ];
  const usedWeight = parts.reduce((sum, p) => sum + (p.v === null ? 0 : p.w), 0);
  const dataSufficient = hexScoreResolved && baziTotalResolved;
  const missingSignals: string[] = [
    ...(hexScoreResolved ? [] : ['皇极卦气分']),
    ...(baziTotalResolved ? [] : ['八字总评分']),
    ...(liunianScoreResolved ? [] : ['八字流年分（该年未算）']),
  ];
  const overallScore = usedWeight > 0
    ? Math.max(0, Math.min(100, Math.round(
        parts.reduce((sum, p) => sum + (p.v === null ? 0 : p.v * p.w), 0) / usedWeight,
      )))
    : 50;

  // ── 一致性置信度（0-1）──
  const scoreDiff = Math.abs(hexScore - baziTotal);
  const baseCorrelation = correlationResult.correlation === '一致' ? 0.8
    : correlationResult.correlation === '相反' ? 0.3 : 0.55;
  const confidence = Math.max(0, Math.min(1,
    baseCorrelation + (matchResult.score - 50) * 0.003 - scoreDiff * 0.002,
  ));

  // ── 共鸣点与冲突点 ──
  const synergyPoints: string[] = [];
  const conflictPoints: string[] = [];

  if (correlationResult.correlation === '一致') {
    synergyPoints.push(`皇极卦气分(${hexScore})与八字总分(${baziTotal})方向一致`);
  }
  if (matchResult.match === '比和' || matchResult.match === '相生') {
    synergyPoints.push(`卦五行(${hexElement})${matchResult.match}用神(${yongShen})，五行层面互补`);
  }
  if (dayunScore >= 60 && hexScore >= 60) {
    synergyPoints.push(`大运分(${dayunScore})与卦气分(${hexScore})同为吉向`);
  }

  if (correlationResult.correlation === '相反') {
    conflictPoints.push(`皇极卦气分(${hexScore})与八字总分(${baziTotal})方向矛盾`);
  }
  if (matchResult.match === '相克') {
    conflictPoints.push(`卦五行(${hexElement})克用神(${yongShen})，五行层面冲突`);
  }
  if (dayunScore <= 40 && hexScore >= 60) {
    conflictPoints.push(`大运低迷(${dayunScore})但卦气偏旺(${hexScore})，信号不一致`);
  }
  if (dayunScore >= 60 && hexScore <= 40) {
    conflictPoints.push(`大运向好(${dayunScore})但卦气低迷(${hexScore})，需防变数`);
  }

  // ── 综合运势文字 ──
  let overallFortune: string;
  if (!dataSufficient) {
    // B3975：缺分量 ⇒ 不落吉凶等级（等级是读者会当真的结论）
    overallFortune = `数据不足（缺${missingSignals.join('、')}），不作双系统综合评级；以下仅列已可用分项。`;
  } else if (overallScore >= 78) overallFortune = '双系统综合运势大吉，天时地利人和齐聚，宜大展宏图。';
  else if (overallScore >= 62) overallFortune = '双系统综合运势吉利，整体向好，宜积极把握机遇。';
  else if (overallScore >= 45) overallFortune = '双系统综合运势平稳，无大起落，宜守成巩固。';
  else if (overallScore >= 30) overallFortune = '双系统综合运势偏弱，诸事宜缓，不宜冒进。';
  else overallFortune = '双系统综合运势低迷，宜韬光养晦、静待时机。';

  // ── 综合建议 ──
  const advice = generateAdvice(
    matchResult.match,
    matchResult.score,
    correlationResult.correlation,
    overallScore,
    confidence,
  );

  return {
    hexagramName: hexName,
    hexagramElement: hexElement,
    baziYongShen: yongShen,
    baziJiShen: jiShen,
    elementMatch: matchResult.match,
    matchAnalysis: matchResult.analysis,
    matchScore: matchResult.score,

    hexagramScore: hexScore,
    baziDayunScore: dayunScore,
    baziLiunianScore: liunianScore, // B3977：-1 表示该年未算过（≠ 50 分的“平平”）
    baziTotalScore: baziTotal,
    /** B3975：任一侧缺失 ⇒ overallScore 为「按可用分量归一化」的结果，不是完整评级 */
    dataSufficient,
    missingSignals,
    scoreCorrelation: correlationResult.correlation,
    correlationAnalysis: correlationResult.analysis,

    overallFortune,
    overallScore,
    confidence: Math.round(confidence * 100) / 100,
    advice,

    details: {
      // B3975：分项趋势同样要判“有没有分”（0 分不等于偏凶）
      hexagramTrend: hexScoreResolved
        ? (hexScore >= 60 ? '卦象趋势偏吉' : hexScore <= 40 ? '卦象趋势偏凶' : '卦象趋势中性')
        : '卦象分数缺失，趋势未判定',
      baziTrend: baziTotalResolved
        ? (baziTotal >= 60 ? '八字趋势偏吉' : baziTotal <= 40 ? '八字趋势偏凶' : '八字趋势中性')
        : '八字总分缺失，趋势未判定',
      synergyPoints,
      conflictPoints,
    },
  };
}

/**
 * 快捷方法：仅比较卦五行与用神五行
 */
export function compareHexagramAndYongshen(
  hexagramName: string,
  yongShen: string,
  jiShen: string = '',
): { match: ElementMatchType; analysis: string; score: number } {
  const hexData = HEXAGRAM_MAP[hexagramName] || HEXAGRAMS[0];
  // B3916：`hexData.element` 与卦五行都查不到 ⇒ 空串（下游 `determineElementMatch` 会返回"数据不完整，无法判定"+50）
  const hexElement = hexData.element ?? TRIGRAM_ELEMENT[hexData.upperTrigram] ?? '';
  return determineElementMatch(hexElement, yongShen, jiShen);
}
