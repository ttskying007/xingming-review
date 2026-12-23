/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 女命专用引擎（基于《滴天髓》女命章）
 *
 * 核心分析维度：
 *   - 夫星分析（官/杀，灵活取用）
 *   - 子星分析（食/伤，灵活取用）
 *   - 婚姻评估（克夫风险）
 *   - 子女评估（无子风险）
 *
 * 灵活取用规则（《滴天髓》）：
 *   夫星：官星太旺 → 以伤官为夫；官星太微 → 以财为夫；官杀混杂 → 取清者为夫
 *   子星：伤官太旺 → 以印为子；伤官太微 → 以比肩为子
 *
 * 克夫条件：官星微 + 无财星 + 日主强 + 伤官重 → 必克夫
 * 无子条件：火炎土燥 / 水泛木浮 / 金寒水冷 / 重叠印绶 → 无子
 *
 * ★B336 勘误（语料对拍）：analyzeHusbandStar 原实现规则2（官星太微）先截获
 * guanCount===0，致「七杀为夫星（无正官）」末尾分支为死代码——无官有杀女命
 * 被误判「官星太微」或「以财代夫」。已新增「无官有杀→七杀为夫」规则；
 * 「太微」判据同步改为官杀合计力量（与《滴天髓》「官星太微，以财为夫」对齐，
 * 杀亦夫星不应单独拉低判定）。
 * 语料实锚：ditiansui_chanwei.txt 女命章「若官星太旺，以伤官为夫，官星太微，
 * 以财为夫」「若伤官太旺，以印为子；伤官太微，以比肩为子」；qianli_minggao.txt
 * 六亲篇「夫：克我之官杀为夫」「火炎土燥，无子。水泛木浮，无子。金寒水冷，
 * 无子。重叠印绶，无子」。
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  ZHI_CANG_GAN,
} from "./bazi_engine.ts";
import type { BaziScoring } from "./bazi_scoring.ts";
import { TIANGAN, BRANCHES as DIZHI } from "../constants.ts";
import { getElement } from "./bazi_wuxing_utils.ts";

// ============================================================
// 一、类型声明
// ============================================================

/** 夫星 / 子星分析 */
interface StarAnalysis {
  primaryStar: string;      // 主星（夫：官或杀；子：食或伤）
  flexibleStar?: string;    // 灵活取用的星
  strength: number;         // 星力 0-100
  analysis: string;
}

/** 婚姻评估 */
interface MarriageEval {
  score: number;            // 0-100
  kefuRisk: boolean;        // 克夫风险
  conditions: string[];     // 满足的条件
  analysis: string;
}

/** 子女评估 */
interface ChildrenEval {
  score: number;            // 0-100
  wuziRisk: boolean;        // 无子风险
  conditions: string[];
  analysis: string;
}

/** 女命完整分析结果 */
export interface NumingAnalysis {
  husbandStar: StarAnalysis;
  childStar: StarAnalysis;
  marriage: MarriageEval;
  children: ChildrenEval;
  summary: string;
}

// ============================================================
// 三、辅助函数
// ============================================================

/**
 * 统计某天干十神在四柱（天干+地支藏干）中出现的次数
 */
function countShishen(dayGan: string, chart: BaziChart, targetGods: string[]): number {
  let count = 0;
  const pillars: PillarData[] = [chart.year, chart.month, chart.day, chart.hour];

  for (const p of pillars) {
    // 天干十神
    const ganGod = getTenGod(dayGan, p.gan);
    if (targetGods.includes(ganGod)) count++;

    // 地支藏干十神
    const cangs = ZHI_CANG_GAN[p.zhi] || [];
    for (const cg of cangs) {
      const cgGod = getTenGod(dayGan, cg);
      if (targetGods.includes(cgGod)) count++;
    }
  }
  return count;
}

/**
 * 计算某种十神的综合力量（基于四柱出现次数 + 月令加权）
 */
function calcStarStrength(dayGan: string, chart: BaziChart, targetGods: string[]): number {
  let base = 0;
  const pillars: PillarData[] = [chart.year, chart.month, chart.day, chart.hour];

  for (const p of pillars) {
    const ganGod = getTenGod(dayGan, p.gan);
    if (targetGods.includes(ganGod)) base += 15;

    const cangs = ZHI_CANG_GAN[p.zhi] || [];
    // 主气权重10，中气权重6，余气权重3
    const weights = [10, 6, 3];
    cangs.forEach((cg, idx) => {
      // B3976：藏干最多 3 个，权重表 3 项 —— 越界即不变式失效（旧写法兜 3 分）
      if (idx >= weights.length) {
        throw new Error(`藏干权重越界：${p.zhi} 第 ${idx + 1} 个藏干无对应权重`);
      }
      const cgGod = getTenGod(dayGan, cg);
      if (targetGods.includes(cgGod)) base += weights[idx];
    });
  }

  // 月令加成（月支主气为月令，力量最大）
  const monthMainCang = (ZHI_CANG_GAN[chart.month.zhi] || [])[0] || '';
  if (monthMainCang) {
    const monthGod = getTenGod(dayGan, monthMainCang);
    if (targetGods.includes(monthGod)) base += 20;
  }

  return Math.min(100, Math.max(0, base));
}

/**
 * 判断日主旺衰程度（简化版：基于 baziScoring.wangshuaiLevel）
 */
function isDayMasterStrong(scoring: BaziScoring): boolean {
  const lvl = scoring.wangshuaiLevel;
  return lvl === '极旺' || lvl === '偏旺';
}

// ============================================================
// 四、夫星分析（《滴天髓》灵活取用）
// ============================================================

function analyzeHusbandStar(
  dayGan: string,
  chart: BaziChart,
  scoring: BaziScoring,
): StarAnalysis {
  const guanStrength = calcStarStrength(dayGan, chart, ['正官']);
  const shaStrength = calcStarStrength(dayGan, chart, ['七杀']);
  const shangStrength = calcStarStrength(dayGan, chart, ['伤官']);
  const caiStrength = calcStarStrength(dayGan, chart, ['正财', '偏财']);

  const guanCount = countShishen(dayGan, chart, ['正官']);
  const shaCount = countShishen(dayGan, chart, ['七杀']);
  const totalGuanSha = guanCount + shaCount;

  let primaryStar = '正官';
  let flexibleStar: string | undefined;
  let strength = guanStrength;
  const analysisParts: string[] = [];

  // 规则1：官星太旺（≥3处出现且力量>60）→ 以伤官为夫
  if (totalGuanSha >= 3 && guanStrength + shaStrength > 60) {
    flexibleStar = '伤官';
    primaryStar = '伤官（官星太旺，以伤官代夫）';
    strength = shangStrength;
    analysisParts.push('官星太旺，依《滴天髓》灵活取伤官为夫星');
  }
  // ★B336 勘误：无官有杀→七杀为夫。原实现规则2（官星太微）先截获 guanCount===0，
  // 致末尾「七杀为夫星（无正官）」分支成为死代码——无官有杀女命被误判
  // 「官星太微，夫缘薄弱/以财代夫」，永不识别七杀为夫。依《千里命稿》六亲篇
  // 「夫：克我之官杀为夫」（qianli_minggao.txt 实锚），官杀皆可为夫星。
  else if (guanCount === 0 && shaCount > 0) {
    primaryStar = '七杀';
    strength = shaStrength;
    analysisParts.push(`七杀为夫星（无正官，依《千里命稿》「克我之官杀为夫」），力量${strength >= 60 ? '旺盛' : strength >= 30 ? '中等' : '偏弱'}`);
  }
  // 规则2：官杀全无或官杀力量俱微（太微）→ 以财为夫（《滴天髓》：官星太微，以财为夫）
  else if (totalGuanSha === 0 || guanStrength + shaStrength < 20) {
    if (caiStrength > 0) {
      flexibleStar = '正财/偏财';
      primaryStar = '财星（官杀太微，以财代夫）';
      strength = caiStrength;
      analysisParts.push('官杀太微，依《滴天髓》灵活取财星为夫');
    } else {
      primaryStar = '官杀皆无（夫缘薄弱）';
      analysisParts.push('官杀全无且无财星，夫缘较薄');
    }
  }
  // 规则3：官杀混杂 → 取清者（合去一杀）为夫
  else if (guanCount > 0 && shaCount > 0) {
    analysisParts.push('官杀混杂，宜取清者（合去一杀留官，或合去一官留杀）为夫');
    // 判断哪个更强，以强者为夫
    if (shaStrength > guanStrength) {
      primaryStar = '七杀（官杀混杂取杀为夫）';
      strength = shaStrength;
    } else {
      primaryStar = '正官（官杀混杂取官为夫）';
      strength = guanStrength;
    }
  }
  // 正常情况（有官无杀且官星不微）
  else {
    primaryStar = '正官';
    strength = guanStrength;
    analysisParts.push(`正官为夫星，力量${strength >= 60 ? '旺盛' : strength >= 30 ? '中等' : '偏弱'}`);
  }

  return {
    primaryStar,
    flexibleStar,
    strength,
    analysis: analysisParts.join('；'),
  };
}

// ============================================================
// 五、子星分析（《滴天髓》灵活取用）
// ============================================================

function analyzeChildStar(
  dayGan: string,
  chart: BaziChart,
  scoring: BaziScoring,
): StarAnalysis {
  const shiStrength = calcStarStrength(dayGan, chart, ['食神']);
  const shangStrength = calcStarStrength(dayGan, chart, ['伤官']);
  const yinStrength = calcStarStrength(dayGan, chart, ['正印', '偏印']);
  const biStrength = calcStarStrength(dayGan, chart, ['比肩', '劫财']);

  const shiCount = countShishen(dayGan, chart, ['食神']);
  const shangCount = countShishen(dayGan, chart, ['伤官']);
  const totalShiShang = shiCount + shangCount;

  let primaryStar = '食神';
  let flexibleStar: string | undefined;
  let strength = shiStrength;
  const analysisParts: string[] = [];

  // 女命以食神/伤官为子星
  // 规则1：伤官太旺（≥3处且力量>60）→ 以印为子
  if (totalShiShang >= 3 && shangStrength + shiStrength > 60) {
    flexibleStar = '正印/偏印';
    primaryStar = '印星（伤官太旺，以印为子）';
    strength = yinStrength;
    analysisParts.push('伤官太旺，依《滴天髓》灵活取印星为子');
  }
  // 规则2：伤官太微（0处或力量<20）→ 以比肩为子
  else if (totalShiShang === 0 || shiStrength + shangStrength < 20) {
    if (biStrength > 0) {
      flexibleStar = '比肩/劫财';
      primaryStar = '比肩（伤官太微，以比肩为子）';
      strength = biStrength;
      analysisParts.push('食伤太微，依《滴天髓》灵活取比肩为子');
    } else {
      primaryStar = '食神（食伤太微，子缘薄弱）';
      analysisParts.push('食伤太微且无比肩，子缘较薄');
    }
  }
  // 正常情况
  else {
    if (shiCount > 0) {
      primaryStar = '食神';
      strength = shiStrength;
      analysisParts.push(`食神为子星，力量${strength >= 60 ? '旺盛' : strength >= 30 ? '中等' : '偏弱'}`);
    } else if (shangCount > 0) {
      primaryStar = '伤官';
      strength = shangStrength;
      analysisParts.push(`伤官为子星（无食神），力量${strength >= 60 ? '旺盛' : strength >= 30 ? '中等' : '偏弱'}`);
    }
  }

  return {
    primaryStar,
    flexibleStar,
    strength,
    analysis: analysisParts.join('；'),
  };
}

// ============================================================
// 六、婚姻评估（克夫风险判定）
// ============================================================

function evaluateMarriage(
  dayGan: string,
  chart: BaziChart,
  scoring: BaziScoring,
  husbandStar: StarAnalysis,
): MarriageEval {
  const conditions: string[] = [];
  let riskScore = 0; // 克夫风险累计
  const dayStrong = isDayMasterStrong(scoring);

  const guanStrength = calcStarStrength(dayGan, chart, ['正官']);
  const shaStrength = calcStarStrength(dayGan, chart, ['七杀']);
  const shangStrength = calcStarStrength(dayGan, chart, ['伤官']);
  const caiStrength = calcStarStrength(dayGan, chart, ['正财', '偏财']);
  const guanCount = countShishen(dayGan, chart, ['正官']);
  const shangCount = countShishen(dayGan, chart, ['伤官']);

  // 克夫条件组合
  // 条件1：官星微弱
  if (guanStrength < 20 && countShishen(dayGan, chart, ['正官', '七杀']) <= 1) {
    conditions.push('官星微弱');
    riskScore += 20;
  }

  // 条件2：无财星（财能生官）
  if (caiStrength < 10) {
    conditions.push('无财星生官');
    riskScore += 15;
  }

  // 条件3：日主强旺
  if (dayStrong) {
    conditions.push('日主强旺');
    riskScore += 15;
  }

  // 条件4：伤官重重
  if (shangCount >= 2 || shangStrength >= 50) {
    conditions.push('伤官重重');
    riskScore += 25;
  }

  // 条件5：日支逢冲（婚宫不稳）
  const dayZhi = chart.day.zhi;
  const clashMap: Record<string, string> = {
    '子': '午', '丑': '未', '寅': '申', '卯': '酉', '辰': '戌', '巳': '亥',
    '午': '子', '未': '丑', '申': '寅', '酉': '卯', '戌': '辰', '亥': '巳',
  };
  const pillars: PillarData[] = [chart.year, chart.month, chart.hour];
  for (const p of pillars) {
    if (clashMap[p.zhi] === dayZhi) {
      conditions.push(`日支${dayZhi}被${p.zhi}冲，婚宫不稳`);
      riskScore += 15;
      break;
    }
  }

  // 条件6：官杀混杂
  if (guanCount > 0 && countShishen(dayGan, chart, ['七杀']) > 0) {
    conditions.push('官杀混杂，感情复杂');
    riskScore += 10;
  }

  // 综合判定
  const kefuRisk = riskScore >= 50;
  let score = Math.max(0, Math.min(100, 100 - riskScore));

  // 夫星力量修正
  if (husbandStar.strength >= 60) score = Math.min(100, score + 10);
  if (husbandStar.strength < 30) score = Math.max(0, score - 10);

  const analysisParts: string[] = [];
  if (kefuRisk) {
    analysisParts.push('克夫风险较高');
    analysisParts.push(`满足条件：${conditions.join('、')}`);
    analysisParts.push('宜晚婚或配年长之夫，可化解部分不利');
  } else if (riskScore >= 30) {
    analysisParts.push('婚姻有波折但非克夫之命');
    analysisParts.push(`注意因素：${conditions.join('、')}`);
  } else {
    analysisParts.push('婚姻运势较好');
    if (conditions.length > 0) {
      analysisParts.push(`轻微注意：${conditions.join('、')}`);
    }
  }

  return {
    score,
    kefuRisk,
    conditions,
    analysis: analysisParts.join('，'),
  };
}

// ============================================================
// 七、子女评估（无子风险判定）
// ============================================================

function evaluateChildren(
  dayGan: string,
  chart: BaziChart,
  scoring: BaziScoring,
  childStar: StarAnalysis,
): ChildrenEval {
  const conditions: string[] = [];
  let riskScore = 0;

  const dayEl = getElement(dayGan);
  const monthZhi = chart.month.zhi;
  const monthEl = getElement(monthZhi);

  // 统计印星力量
  const yinStrength = calcStarStrength(dayGan, chart, ['正印', '偏印']);
  const yinCount = countShishen(dayGan, chart, ['正印', '偏印']);

  // 统计全局五行分布
  const elementCount: Record<string, number> = { '金': 0, '木': 0, '水': 0, '火': 0, '土': 0 };
  const pillars: PillarData[] = [chart.year, chart.month, chart.day, chart.hour];
  for (const p of pillars) {
    const gEl = getElement(p.gan);
    const zEl = getElement(p.zhi);
    if (gEl) elementCount[gEl] = (elementCount[gEl] || 0) + 1;
    if (zEl) elementCount[zEl] = (elementCount[zEl] || 0) + 1;
  }

  // 无子条件1：火炎土燥（火土过旺）
  if ((elementCount['火'] >= 3 && elementCount['土'] >= 2) ||
      (dayEl === '火' && monthEl === '火' && elementCount['土'] >= 2)) {
    conditions.push('火炎土燥');
    riskScore += 25;
  }

  // 无子条件2：水泛木浮（水过旺木漂）
  if ((elementCount['水'] >= 4) ||
      (dayEl === '木' && elementCount['水'] >= 3)) {
    conditions.push('水泛木浮');
    riskScore += 25;
  }

  // 无子条件3：金寒水冷（金水过旺无火）
  if ((elementCount['金'] >= 3 && elementCount['水'] >= 2 && elementCount['火'] === 0) ||
      (dayEl === '水' && monthEl === '金' && elementCount['火'] === 0)) {
    conditions.push('金寒水冷');
    riskScore += 25;
  }

  // 无子条件4：重叠印绶（印星过重克食伤）
  if (yinCount >= 3 || yinStrength >= 70) {
    conditions.push('重叠印绶克子');
    riskScore += 30;
  }

  // 辅助条件：食伤完全缺失
  const shiShangCount = countShishen(dayGan, chart, ['食神', '伤官']);
  if (shiShangCount === 0) {
    conditions.push('食伤完全缺失');
    riskScore += 20;
  }

  // 辅助条件：时柱（子女宫）逢冲
  const hourZhi = chart.hour.zhi;
  const clashMap: Record<string, string> = {
    '子': '午', '丑': '未', '寅': '申', '卯': '酉', '辰': '戌', '巳': '亥',
    '午': '子', '未': '丑', '申': '寅', '酉': '卯', '戌': '辰', '亥': '巳',
  };
  for (const p of [chart.year, chart.month, chart.day]) {
    if (clashMap[p.zhi] === hourZhi) {
      conditions.push(`时支${hourZhi}被${p.zhi}冲，子女宫不稳`);
      riskScore += 10;
      break;
    }
  }

  // 综合判定
  const wuziRisk = riskScore >= 50;
  let score = Math.max(0, Math.min(100, 100 - riskScore));

  // 子星力量修正
  if (childStar.strength >= 60) score = Math.min(100, score + 10);
  if (childStar.strength < 30) score = Math.max(0, score - 10);

  const analysisParts: string[] = [];
  if (wuziRisk) {
    analysisParts.push('无子风险较高');
    analysisParts.push(`满足条件：${conditions.join('、')}`);
    analysisParts.push('需结合大运流年食伤旺地综合判断');
  } else if (riskScore >= 25) {
    analysisParts.push('子女缘有波折');
    analysisParts.push(`注意因素：${conditions.join('、')}`);
  } else {
    analysisParts.push('子女运势较好');
    if (conditions.length > 0) {
      analysisParts.push(`轻微注意：${conditions.join('、')}`);
    }
  }

  return {
    score,
    wuziRisk,
    conditions,
    analysis: analysisParts.join('，'),
  };
}

// ============================================================
// 八、女命分析主函数
// ============================================================

/**
 * 女命专用分析（基于《滴天髓》女命章）
 *
 * @param baziChart   八字排盘数据
 * @param baziScoring 八字评分数据
 * @returns NumingAnalysis
 */
export function analyzeNuming(
  baziChart: BaziChart,
  baziScoring: BaziScoring,
): NumingAnalysis {
  const dayGan = baziChart.day.gan;

  // 1. 夫星分析
  const husbandStar = analyzeHusbandStar(dayGan, baziChart, baziScoring);

  // 2. 子星分析
  const childStar = analyzeChildStar(dayGan, baziChart, baziScoring);

  // 3. 婚姻评估
  const marriage = evaluateMarriage(dayGan, baziChart, baziScoring, husbandStar);

  // 4. 子女评估
  const children = evaluateChildren(dayGan, baziChart, baziScoring, childStar);

  // 5. 生成总结
  const summaryParts: string[] = [];
  summaryParts.push('【女命分析（《滴天髓》女命章）】');
  summaryParts.push(`夫星：${husbandStar.primaryStar}，力量${husbandStar.strength}/100。${husbandStar.analysis}`);
  summaryParts.push(`子星：${childStar.primaryStar}，力量${childStar.strength}/100。${childStar.analysis}`);
  summaryParts.push(`婚姻评分：${marriage.score}/100，${marriage.analysis}`);
  summaryParts.push(`子女评分：${children.score}/100，${children.analysis}`);

  if (marriage.kefuRisk) {
    summaryParts.push('⚠ 克夫风险提示：宜晚婚或配年长之夫，以化解不利。');
  }
  if (children.wuziRisk) {
    summaryParts.push('⚠ 无子风险提示：需待食伤旺运方有子息之喜。');
  }

  return {
    husbandStar,
    childStar,
    marriage,
    children,
    summary: summaryParts.join('\n'),
  };
}
