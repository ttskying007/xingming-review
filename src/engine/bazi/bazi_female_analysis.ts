/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 女命专用论断模块 (Female Destiny Analysis Module)
 *
 * 包含：
 *   1. 女命格局专论：夫子二星对女命的特殊影响
 *   2. 婚姻宫详批：日支（配偶宫）的详细分析
 *   3. 夫子二星专论：夫星（官杀）与子星（食伤）
 *   4. 女命大运婚姻走势：各大运对婚姻的影响
 *
 * 参考：《子平真诠》《三命通会》《滴天髓》女命篇
 *
 * 子星取法口径（B103 溯源标注）：本模块子星 = 伤官、食神 = 女，
 * 依《渊海子平》论女命子息原文「女命取伤官是子，食神是女；若见印绶枭神，难得子也」
 * （《三命通会》卷十论女命另有「食神得地子利也」异文，属版本分歧；
 * 事件层 bazi_kinship 采用《三命》口径，本静态分析采用《渊海》口径——
 * 各按古籍可溯源，不合并，两处均诚实标注）。
 */

import {
  type BaziChart,
  getTenGod,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import type { BaziScoring, DayunScore } from './bazi_scoring.ts';
import { CLASH_MAP } from '../constants.ts';
import {
  getElement,
  elementIGenerate,
  elementThatOvercomesMe,
} from './bazi_wuxing_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface FemaleDestinyResult {
  /** 女命格局专论 */
  geJuAnalysis: string;
  /** 婚姻宫详批 */
  marriagePalaceAnalysis: MarriagePalaceResult;
  /** 夫子二星专论 */
  husbandChildAnalysis: HusbandChildResult;
  /** 大运婚姻走势 */
  dayunMarriageTrends: DayunMarriageTrend[];
  /** 综合批断（200-300字） */
  summary: string;
}

export interface MarriagePalaceResult {
  /** 日支（配偶宫）本气十神 */
  dayZhiTenGod: string;
  /** 配偶宫详批 */
  palaceReading: string;
  /** 六合/三合/冲/刑情况 */
  relationships: string[];
  /** 婚姻稳定度评估（0-100） */
  stabilityScore: number;
}

export interface HusbandChildResult {
  /** 夫星（正官）状态 */
  husbandStar: StarStatus;
  /** 偏夫（七杀）状态 */
  loverStar: StarStatus;
  /** 子星（食神为女、伤官为子）状态 */
  childStar: StarStatus;
  /** 夫子二星综合论断 */
  reading: string;
}

export interface StarStatus {
  name: string;
  strength: '旺' | '相' | '休' | '囚' | '死' | '无';
  position: string;
  description: string;
}

export interface DayunMarriageTrend {
  age: number;
  ganzhi: string;
  effect: string;
  marriageImpact: '大吉' | '小吉' | '平' | '小凶' | '大凶';
  detail: string;
}

// ═══════════════════════════════════════════
// 地支六合表
// ═══════════════════════════════════════════

// B737：LIU_HE 收敛单源（constants.ts，消费点别名保持原接口）
import { LIU_HE as LIU_HE_MAP } from '../constants.ts';

/** 地支三合表 */
const SAN_HE_MAP: Record<string, string[]> = {
  '申': ['子', '辰'], '子': ['申', '辰'], '辰': ['申', '子'],
  '寅': ['午', '戌'], '午': ['寅', '戌'], '戌': ['寅', '午'],
  '巳': ['酉', '丑'], '酉': ['巳', '丑'], '丑': ['巳', '酉'],
  '亥': ['卯', '未'], '卯': ['亥', '未'], '未': ['亥', '卯'],
};

/** 地支相刑表 */
const XING_MAP: Record<string, string[]> = {
  '丑': ['戌', '未'], '戌': ['丑', '未'], '未': ['丑', '戌'],
  '寅': ['巳', '申'], '巳': ['寅', '申'], '申': ['寅', '巳'],
  '子': ['卯'], '卯': ['子'],
  '辰': ['辰'], '午': ['午'], '酉': ['酉'], '亥': ['亥'],
};

// ═══════════════════════════════════════════
// 核心分析函数
// ═══════════════════════════════════════════

/**
 * 女命专用论断主函数
 */
export function analyzeFemaleDestiny(
  chart: BaziChart,
  scoring?: BaziScoring,
): FemaleDestinyResult {
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;
  const dayElement = getElement(dayGan);

  // 1. 女命格局专论
  const geJuAnalysis = analyzeFemaleGeJu(chart, dayGan, dayElement);

  // 2. 婚姻宫详批
  const marriagePalaceAnalysis = analyzeMarriagePalace(chart, dayGan, dayZhi);

  // 3. 夫子二星专论
  const husbandChildAnalysis = analyzeHusbandChildStars(chart, dayGan, dayElement);

  // 4. 大运婚姻走势
  const dayunMarriageTrends = analyzeDayunMarriageTrends(chart, dayGan, scoring);

  // 5. 综合批断
  const summary = generateFemaleSummary(
    geJuAnalysis,
    marriagePalaceAnalysis,
    husbandChildAnalysis,
    dayunMarriageTrends,
  );

  return {
    geJuAnalysis,
    marriagePalaceAnalysis,
    husbandChildAnalysis,
    dayunMarriageTrends,
    summary,
  };
}

/**
 * 女命格局专论：夫子二星对女命的特殊影响
 */
function analyzeFemaleGeJu(
  chart: BaziChart,
  dayGan: string,
  dayElement: string,
): string {
  const parts: string[] = [];

  // 检查四柱天干十神分布
  const stemGods = [chart.year.gan, chart.month.gan, chart.hour.gan].map(
    g => getTenGod(dayGan, g)
  );

  const hasZhengGuan = stemGods.includes('正官') ||
    (ZHI_CANG_GAN[chart.day.zhi] || []).some(cg => getTenGod(dayGan, cg) === '正官');
  const hasQiSha = stemGods.includes('七杀') ||
    (ZHI_CANG_GAN[chart.day.zhi] || []).some(cg => getTenGod(dayGan, cg) === '七杀');
  const hasShangGuan = stemGods.includes('伤官') ||
    (ZHI_CANG_GAN[chart.day.zhi] || []).some(cg => getTenGod(dayGan, cg) === '伤官');

  // 官杀混杂
  if (hasZhengGuan && hasQiSha) {
    parts.push('女命官杀混杂，主婚姻多变，感情经历丰富。须印星化杀或食伤制杀方可稳定。');
  } else if (hasZhengGuan && !hasQiSha) {
    parts.push('女命正官一位清透，主婚姻端正，配偶品行良好，夫妻相敬如宾。');
  } else if (hasQiSha && !hasZhengGuan) {
    parts.push('女命七杀为夫，主配偶性格刚强有权威，婚姻中多有压力感，但配偶有能力。');
  } else {
    parts.push('女命无官杀透干，夫星不显，主晚婚或婚姻淡薄，须待大运流年官杀到位方可成婚。');
  }

  // 伤官克官
  if (hasShangGuan && hasZhengGuan) {
    parts.push('命局伤官见官，女命大忌，主克夫或婚姻多波折。须印星制伤官方可化解。');
  } else if (hasShangGuan && !hasZhengGuan) {
    parts.push('命局有伤官无正官，伤官伤尽反为奇，主女命聪明能干，事业有成。');
  }

  // 食伤旺克官
  const shiShangCount = stemGods.filter(g => g === '食神' || g === '伤官').length;
  if (shiShangCount >= 2) {
    parts.push('食伤星旺透，女命克夫星，主配偶事业多阻或健康欠佳，宜晚婚为佳。');
  }

  return parts.join('');
}

/**
 * 婚姻宫详批：日支（配偶宫）的详细分析
 */
function analyzeMarriagePalace(
  chart: BaziChart,
  dayGan: string,
  dayZhi: string,
): MarriagePalaceResult {
  const dayCang = ZHI_CANG_GAN[dayZhi] || [];
  const dayZhiTenGod = dayCang.length > 0 ? getTenGod(dayGan, dayCang[0]) : '未知';
  const relationships: string[] = [];
  let stabilityScore = 65;

  const otherZhis = [chart.year.zhi, chart.month.zhi, chart.hour.zhi];

  // 检查六合
  if (LIU_HE_MAP[dayZhi] && otherZhis.includes(LIU_HE_MAP[dayZhi])) {
    relationships.push(`日支${dayZhi}与${LIU_HE_MAP[dayZhi]}六合，主配偶与自己缘分深厚，婚姻和睦。`);
    stabilityScore += 10;
  }

  // 检查三合
  const sanhePartners = SAN_HE_MAP[dayZhi] || [];
  const sanheCount = sanhePartners.filter(z => otherZhis.includes(z)).length;
  if (sanheCount >= 2) {
    relationships.push(`日支${dayZhi}成三合局，主婚姻稳固，夫妻同心。`);
    stabilityScore += 8;
  } else if (sanheCount === 1) {
    relationships.push(`日支${dayZhi}有三合半合，主配偶有缘相聚。`);
    stabilityScore += 4;
  }

  // 检查六冲
  const clashed = CLASH_MAP[dayZhi];
  if (clashed && otherZhis.includes(clashed)) {
    relationships.push(`日支${dayZhi}逢${clashed}冲，主婚姻多波折，夫妻关系时有动荡。`);
    stabilityScore -= 15;
  }

  // 检查相刑
  const xingTargets = XING_MAP[dayZhi] || [];
  for (const xt of xingTargets) {
    if (otherZhis.includes(xt)) {
      relationships.push(`日支${dayZhi}逢${xt}刑，主婚姻中多有口舌是非，夫妻间需多包容。`);
      stabilityScore -= 10;
      break;
    }
  }

  // 配偶宫十神论断
  let palaceReading = '';
  switch (dayZhiTenGod) {
    case '正官':
      palaceReading = '日坐正官，女命大吉。配偶品行端正，有社会地位，婚姻美满。';
      break;
    case '七杀':
      palaceReading = '日坐七杀，配偶性格强势有权威。婚姻中有压力但有保护力，需注意沟通。';
      break;
    case '正财':
      palaceReading = '日坐正财，配偶善于理财，家庭经济稳固。婚姻注重物质基础。';
      break;
    case '偏财':
      palaceReading = '日坐偏财，配偶有商业头脑或家境富裕。婚姻中财运亨通。';
      break;
    case '正印':
      palaceReading = '日坐正印，配偶有学识有教养，为人慈祥。婚姻注重精神契合。';
      break;
    case '偏印':
      palaceReading = '日坐偏印，配偶有特殊才华但性格内向。婚姻中精神交流多于物质享受。';
      break;
    case '食神':
      palaceReading = '日坐食神，配偶性格温顺有品味。婚姻生活优渥，注重品质。';
      break;
    case '伤官':
      palaceReading = '日坐伤官，女命忌之。配偶才华出众但性格骄傲，婚姻中多有口角。';
      stabilityScore -= 10;
      break;
    case '比肩':
      palaceReading = '日坐比肩，配偶与自己性格相仿。婚姻强调平等互助，但比肩旺则争吵多。';
      break;
    case '劫财':
      palaceReading = '日坐劫财，配偶性格刚烈。夫妻间竞争感强，须防第三者。';
      stabilityScore -= 8;
      break;
    default:
      palaceReading = `日支坐${dayZhiTenGod}，婚姻宫特性需结合全局分析。`;
  }

  stabilityScore = Math.max(10, Math.min(100, stabilityScore));

  return {
    dayZhiTenGod,
    palaceReading,
    relationships,
    stabilityScore,
  };
}

/**
 * 夫子二星专论
 */
function analyzeHusbandChildStars(
  chart: BaziChart,
  dayGan: string,
  dayElement: string,
): HusbandChildResult {
  const allStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const allCangs: string[] = [];
  for (const zhi of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
    allCangs.push(...(ZHI_CANG_GAN[zhi] || []));
  }
  const allGans = [...allStems, ...allCangs];

  // 夫星（正官）
  const husbandStar = evaluateStarStatus(allGans, dayGan, '正官', chart);
  // 偏夫（七杀）
  const loverStar = evaluateStarStatus(allGans, dayGan, '七杀', chart);
  // 子星（食伤）
  const childStar = evaluateStarStatus(allGans, dayGan, '食神', chart);

  // 综合论断
  const parts: string[] = [];

  if (husbandStar.strength === '旺' || husbandStar.strength === '相') {
    parts.push('夫星旺相，主配偶事业有成，婚姻幸福。');
  } else if (husbandStar.strength === '无') {
    parts.push('夫星不显，主晚婚或配偶缘分淡薄，宜待运中补之。');
  } else if (husbandStar.strength === '囚' || husbandStar.strength === '死') {
    parts.push('夫星衰弱，主配偶事业不顺或健康欠佳，婚姻中需多付出。');
  }

  if (loverStar.strength !== '无' && husbandStar.strength !== '无') {
    parts.push('官杀混杂，感情经历丰富，须谨慎择偶。');
  }

  if (childStar.strength === '旺' || childStar.strength === '相') {
    parts.push('子星旺相，主子女有出息，晚年享子女福。');
  } else if (childStar.strength === '无') {
    parts.push('子星不显，子女缘分较薄，宜注意调理。');
  }

  return {
    husbandStar,
    loverStar,
    childStar,
    reading: parts.join(''),
  };
}

/**
 * 评估十神状态
 */
function evaluateStarStatus(
  allGans: string[],
  dayGan: string,
  targetGod: string,
  chart: BaziChart,
): StarStatus {
  const stemGods = allGans.map(g => getTenGod(dayGan, g));
  const count = stemGods.filter(g => g === targetGod).length;

  let strength: StarStatus['strength'] = '无';
  if (count >= 3) strength = '旺';
  else if (count === 2) strength = '相';
  else if (count === 1) strength = '休';
  else strength = '无';

  // 位置
  const positions: string[] = [];
  if (getTenGod(dayGan, chart.year.gan) === targetGod) positions.push('年柱');
  if (getTenGod(dayGan, chart.month.gan) === targetGod) positions.push('月柱');
  if (getTenGod(dayGan, chart.hour.gan) === targetGod) positions.push('时柱');
  const dayCang = ZHI_CANG_GAN[chart.day.zhi] || [];
  if (dayCang.some(cg => getTenGod(dayGan, cg) === targetGod)) positions.push('日支藏干');

  const position = positions.length > 0 ? positions.join('、') : '不显';
  const description = `${targetGod}在命局中${strength}，出现${count}次，位置：${position}。`;

  return {
    name: targetGod,
    strength,
    position,
    description,
  };
}

/**
 * 大运婚姻走势
 */
function analyzeDayunMarriageTrends(
  chart: BaziChart,
  dayGan: string,
  scoring?: BaziScoring,
): DayunMarriageTrend[] {
  const trends: DayunMarriageTrend[] = [];

  for (const luck of chart.majorLucks) {
    const gan = luck.ganzhi[0];
    const zhi = luck.ganzhi[1];
    const ganGod = getTenGod(dayGan, gan);
    const zhiGod = getTenGod(dayGan, (ZHI_CANG_GAN[zhi] || [])[0] || zhi);

    let marriageImpact: DayunMarriageTrend['marriageImpact'] = '平';
    let detail = '';

    // 官杀运：对女命婚姻影响大
    if (ganGod === '正官' || ganGod === '七杀') {
      marriageImpact = '大吉';
      detail = `大运${luck.ganzhi}走${ganGod}运，主婚姻有成婚或感情升温之象。`;
    } else if (ganGod === '伤官') {
      marriageImpact = '大凶';
      detail = `大运${luck.ganzhi}走伤官运，女命克夫，婚姻多波折口舌。`;
    } else if (ganGod === '食神') {
      marriageImpact = '小凶';
      detail = `大运${luck.ganzhi}走食神运，食神泄官，婚姻中需注意沟通。`;
    } else if (ganGod === '正印' || ganGod === '偏印') {
      marriageImpact = '小吉';
      detail = `大运${luck.ganzhi}走${ganGod}运，印星护身，婚姻中有长辈助力。`;
    } else if (ganGod === '正财' || ganGod === '偏财') {
      marriageImpact = '平';
      detail = `大运${luck.ganzhi}走${ganGod}运，财星耗官，注意家庭经济对婚姻的影响。`;
    } else {
      detail = `大运${luck.ganzhi}走${ganGod}运，对婚姻影响中性。`;
    }

    // 地支与日支的关系
    if (CLASH_MAP[zhi] === chart.day.zhi) {
      marriageImpact = '大凶';
      detail += `地支${zhi}冲日支，婚姻宫受冲，此运婚姻动荡。`;
    } else if (LIU_HE_MAP[zhi] === chart.day.zhi) {
      if (marriageImpact !== '大凶') marriageImpact = '大吉';
      detail += `地支${zhi}合日支，婚姻宫逢合，感情和睦。`;
    }

    trends.push({
      age: luck.age,
      ganzhi: luck.ganzhi,
      effect: ganGod,
      marriageImpact,
      detail,
    });
  }

  return trends;
}

/**
 * 生成综合批断文本
 */
function generateFemaleSummary(
  geJu: string,
  marriage: MarriagePalaceResult,
  husbandChild: HusbandChildResult,
  trends: DayunMarriageTrend[],
): string {
  const parts: string[] = [];

  parts.push('【女命总论】' + geJu);
  parts.push('【婚姻宫】' + marriage.palaceReading);
  if (marriage.relationships.length > 0) {
    parts.push('【宫位关系】' + marriage.relationships.join(''));
  }
  parts.push(`【婚姻稳定度】${marriage.stabilityScore}分（满分100）。`);
  parts.push('【夫子二星】' + husbandChild.reading);

  // 大运走势摘要
  const goodTrends = trends.filter(t => t.marriageImpact === '大吉' || t.marriageImpact === '小吉');
  const badTrends = trends.filter(t => t.marriageImpact === '大凶' || t.marriageImpact === '小凶');
  if (goodTrends.length > 0) {
    parts.push(`【婚姻吉运】${goodTrends.map(t => `${t.age}-${t.age + 9}岁${t.ganzhi}运`).join('、')}。`);
  }
  if (badTrends.length > 0) {
    parts.push(`【婚姻凶运】${badTrends.map(t => `${t.age}-${t.age + 9}岁${t.ganzhi}运`).join('、')}，须谨慎。`);
  }

  return parts.join('');
}
