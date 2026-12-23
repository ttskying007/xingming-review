/**
 * 风水域事件验证引擎
 * 对已知历史事件基于阳宅风水数据进行多维度验证评分
 */

import type { HistoricalEvent, FengshuiReport, SchoolResult, FlyingStarChart } from '../types.ts';

export interface EvidenceStep {
  step: string;
  finding: string;
  score: number;
}

export interface EventValidationResult {
  event: HistoricalEvent;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  score: number;
  reasoningChain: string[];
  evidenceSteps: EvidenceStep[];
}

// 事件类型到飞星组合映射
const EVENT_FLYING_STAR_MAP: Record<string, { stars: number[]; description: string }> = {
  '结婚': { stars: [1, 4], description: '一白桃花/四绿文昌主姻缘' },
  '生育': { stars: [1, 6], description: '一白生气/六白官星主子嗣' },
  '晋升': { stars: [6, 8], description: '六白武曲/八白左辅主仕途' },
  '置业': { stars: [8, 9], description: '八白财星/九紫喜庆主田宅' },
  '健康': { stars: [2, 5], description: '二黑病符/五黄廉贞主疾厄' },
  '灾祸': { stars: [5, 2], description: '五黄大煞/二黑病符主灾殃' },
};

// 三元九运起始年份（每运20年）
const PERIOD_STARTS = [1864, 1884, 1904, 1924, 1944, 1964, 1984, 2004, 2024];

/**
 * 计算某年份所属的元运（1-9运）
 */
function getCurrentPeriod(year: number): number {
  for (let i = PERIOD_STARTS.length - 1; i >= 0; i--) {
    if (year >= PERIOD_STARTS[i]) return i + 1;
  }
  return 1;
}

/**
 * 从玄空飞星结果中提取飞星盘
 */
function extractFlyingStarChart(report: FengshuiReport): FlyingStarChart | null {
  const xuankong = report.results.find(r => r.school === 'xuankong');
  if (!xuankong) return null;
  return (xuankong.details?.chart as FlyingStarChart) ?? null;
}

/**
 * 对多个历史事件进行风水域验证
 */
export function validateEventsAgainstFengshui(
  events: HistoricalEvent[],
  report: FengshuiReport,
  moveInYear?: number
): EventValidationResult[] {
  return events.map(event => validateSingleEvent(event, report, moveInYear));
}

function validateSingleEvent(
  event: HistoricalEvent,
  report: FengshuiReport,
  moveInYear?: number
): EventValidationResult {
  const evidenceSteps: EvidenceStep[] = [];
  const reasoningChain: string[] = [];

  // Step 1: 宅运周期验证
  const periodStep = validatePeriodCycle(event, moveInYear);
  evidenceSteps.push(periodStep);
  reasoningChain.push(periodStep.finding);

  // Step 2: 飞星组合验证
  const flyingStarStep = validateFlyingStars(event, report, moveInYear);
  evidenceSteps.push(flyingStarStep);
  reasoningChain.push(flyingStarStep.finding);

  // Step 3: 方位对应验证
  const directionStep = validateDirection(event, report);
  evidenceSteps.push(directionStep);
  reasoningChain.push(directionStep.finding);

  // Step 4: 流派交叉验证
  const schoolStep = validateSchoolConsensus(event, report);
  evidenceSteps.push(schoolStep);
  reasoningChain.push(schoolStep.finding);

  // 综合评分
  const totalScore = evidenceSteps.reduce((sum, s) => sum + s.score, 0) / Math.max(evidenceSteps.length, 1);
  const grade = totalScore >= 0.85 ? 'A'
    : totalScore >= 0.65 ? 'B'
    : totalScore >= 0.45 ? 'C'
    : totalScore >= 0.25 ? 'D'
    : 'F';

  return { event, grade, score: Number(totalScore.toFixed(2)), reasoningChain, evidenceSteps };
}

/**
 * Step 1: 宅运周期验证
 * 检查事件年份是否处于当运/退运期
 */
function validatePeriodCycle(event: HistoricalEvent, moveInYear?: number): EvidenceStep {
  if (!moveInYear) {
    return {
      step: '宅运周期验证',
      finding: '未提供入住年份，无法判定宅运周期',
      score: 0.3,
    };
  }

  const moveInPeriod = getCurrentPeriod(moveInYear);
  const eventPeriod = getCurrentPeriod(event.year);
  const isAuspiciousEvent = ['结婚', '生育', '晋升', '置业'].includes(event.eventType);
  const isMaleficEvent = ['健康', '灾祸'].includes(event.eventType);

  let score = 0.3;
  let finding: string;

  if (eventPeriod === moveInPeriod) {
    // 事件发生在当运期
    if (isAuspiciousEvent) {
      score = 1.0;
      finding = `事件${event.year}年处于第${eventPeriod}运（当运期），吉事得运而发，宅运与事件时序吻合`;
    } else if (isMaleficEvent) {
      score = 0.5;
      finding = `事件${event.year}年处于第${eventPeriod}运（当运期），凶事在当运期发生，宅运护持力不足`;
    } else {
      score = 0.7;
      finding = `事件${event.year}年处于第${eventPeriod}运（当运期），时序对应合理`;
    }
  } else if (eventPeriod === moveInPeriod - 1 || eventPeriod === moveInPeriod + 1) {
    // 相邻运期
    score = 0.6;
    finding = `事件${event.year}年处于第${eventPeriod}运（入住时为第${moveInPeriod}运），属交运过渡期，气场交替有感`;
  } else {
    // 退运期
    if (isMaleficEvent) {
      score = 0.8;
      finding = `事件${event.year}年处于第${eventPeriod}运（入住为第${moveInPeriod}运），凶事在退运期发生，宅运衰退印证`;
    } else {
      score = 0.2;
      finding = `事件${event.year}年处于第${eventPeriod}运（入住为第${moveInPeriod}运），运期差距较大`;
    }
  }

  return { step: '宅运周期验证', finding, score };
}

/**
 * Step 2: 飞星组合验证
 * 该年度飞星是否对应事件类型
 */
function validateFlyingStars(event: HistoricalEvent, report: FengshuiReport, moveInYear?: number): EvidenceStep {
  const chart = extractFlyingStarChart(report);
  const eventMapping = EVENT_FLYING_STAR_MAP[event.eventType];

  if (!chart || !chart.palaces) {
    return {
      step: '飞星组合验证',
      finding: '无玄空飞星盘数据，无法进行飞星验证',
      score: 0.3,
    };
  }

  if (!eventMapping) {
    return {
      step: '飞星组合验证',
      finding: `事件类型[${event.eventType}]暂无飞星映射规则`,
      score: 0.4,
    };
  }

  // 检查当运飞星盘中是否有关键星组合出现在吉/凶方位
  const [targetStar1, targetStar2] = eventMapping.stars;
  let matchCount = 0;
  const matchDetails: string[] = [];

  for (const palace of chart.palaces) {
    if (palace.direction === '中') continue;
    const stars = [palace.periodStar, palace.mountainStar, palace.facingStar];
    if (stars.includes(targetStar1)) {
      matchCount++;
      matchDetails.push(`${palace.direction}方有${targetStar1}号星`);
    }
    if (stars.includes(targetStar2)) {
      matchCount++;
      matchDetails.push(`${palace.direction}方有${targetStar2}号星`);
    }
  }

  let score = 0.2;
  let finding: string;

  if (matchCount >= 4) {
    score = 1.0;
    finding = `飞星盘中${eventMapping.description}高度显现：${matchDetails.slice(0, 4).join('，')}，与[${event.eventType}]事件强烈对应`;
  } else if (matchCount >= 2) {
    score = 0.7;
    finding = `飞星盘中${eventMapping.description}部分显现：${matchDetails.join('，')}，与[${event.eventType}]有一定对应`;
  } else if (matchCount >= 1) {
    score = 0.4;
    finding = `飞星盘中仅见${eventMapping.description}的微弱信号：${matchDetails.join('，')}，对应关系不强`;
  } else {
    score = 0.1;
    finding = `飞星盘中未见${eventMapping.description}的典型组合，[${event.eventType}]事件缺乏飞星支持`;
  }

  return { step: '飞星组合验证', finding, score };
}

/**
 * Step 3: 方位对应验证
 * 事件相关方位是否在report中标记为吉/凶
 */
function validateDirection(event: HistoricalEvent, report: FengshuiReport): EvidenceStep {
  const isAuspiciousEvent = ['结婚', '生育', '晋升', '置业'].includes(event.eventType);
  const isMaleficEvent = ['健康', '灾祸'].includes(event.eventType);

  // 汇总所有流派的吉凶方位
  const allAuspicious = new Set<string>();
  const allInauspicious = new Set<string>();
  for (const r of report.results) {
    r.auspicious.forEach(d => allAuspicious.add(d));
    r.inauspicious.forEach(d => allInauspicious.add(d));
  }

  if (allAuspicious.size === 0 && allInauspicious.size === 0) {
    return {
      step: '方位对应验证',
      finding: '各流派未返回吉凶方位数据',
      score: 0.3,
    };
  }

  let score = 0.5;
  let finding: string;

  if (isAuspiciousEvent) {
    // 吉事：看流派整体评分是否偏高
    const avgScore = report.results.reduce((sum, r) => sum + r.score, 0) / Math.max(report.results.length, 1);
    if (avgScore >= 70) {
      score = 0.9;
      finding = `宅局整体评分${avgScore.toFixed(0)}分，吉方${allAuspicious.size}个，与吉事[${event.eventType}]气场相合`;
    } else if (avgScore >= 50) {
      score = 0.6;
      finding = `宅局评分${avgScore.toFixed(0)}分居中，吉方${[...allAuspicious].join('、')}，与[${event.eventType}]有中度对应`;
    } else {
      score = 0.3;
      finding = `宅局评分${avgScore.toFixed(0)}分偏低，凶方${allInauspicious.size}个，与吉事[${event.eventType}]气场不太协调`;
    }
  } else if (isMaleficEvent) {
    // 凶事：看凶方数量和严重程度
    if (allInauspicious.size >= 4) {
      score = 0.9;
      finding = `宅局凶方达${allInauspicious.size}个（${[...allInauspicious].slice(0, 4).join('、')}），与凶事[${event.eventType}]高度对应`;
    } else if (allInauspicious.size >= 2) {
      score = 0.6;
      finding = `宅局有${allInauspicious.size}个凶方，与[${event.eventType}]有中度对应`;
    } else {
      score = 0.3;
      finding = `宅局凶方较少，与凶事[${event.eventType}]的方位对应不足`;
    }
  } else {
    // 中性事件
    score = 0.5;
    finding = `中性事件[${event.eventType}]，方位吉凶均衡度一般`;
  }

  return { step: '方位对应验证', finding, score };
}

/**
 * Step 4: 流派交叉验证
 * 多少流派的评分支持该事件
 */
function validateSchoolConsensus(event: HistoricalEvent, report: FengshuiReport): EvidenceStep {
  if (!report.results || report.results.length === 0) {
    return {
      step: '流派交叉验证',
      finding: '无流派分析结果',
      score: 0.2,
    };
  }

  const isAuspiciousEvent = ['结婚', '生育', '晋升', '置业'].includes(event.eventType);
  const totalSchools = report.results.length;

  // 统计有多少流派给出高分（>60）或低分（<40）
  let supportiveCount = 0;
  const supportiveSchools: string[] = [];

  for (const r of report.results) {
    if (isAuspiciousEvent && r.score >= 60) {
      supportiveCount++;
      supportiveSchools.push(r.schoolName);
    } else if (!isAuspiciousEvent && r.score < 40) {
      supportiveCount++;
      supportiveSchools.push(r.schoolName);
    }
  }

  const ratio = supportiveCount / totalSchools;
  let score: number;
  let finding: string;

  if (ratio >= 0.7) {
    score = 1.0;
    finding = `${supportiveCount}/${totalSchools}个流派评分支持[${event.eventType}]事件（${supportiveSchools.slice(0, 3).join('、')}等），高度一致`;
  } else if (ratio >= 0.4) {
    score = 0.6;
    finding = `${supportiveCount}/${totalSchools}个流派支持[${event.eventType}]，共识度中等`;
  } else if (ratio >= 0.2) {
    score = 0.3;
    finding = `仅${supportiveCount}/${totalSchools}个流派支持[${event.eventType}]，流派间分歧较大`;
  } else {
    score = 0.1;
    finding = `无流派评分支持[${event.eventType}]事件，风水数据与事件缺乏交叉印证`;
  }

  return { step: '流派交叉验证', finding, score };
}
