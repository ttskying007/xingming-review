/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数夹照权重分析系统
 *
 * B312 出处校勘：权威基准为《紫微斗数全书》命垣总纲段（语料
 * docs/gj/txt/ziwei_doushu_quanshu.txt L7101-7102）：
 *   「凡命有合照之星，有正照之星，有拱照夹照之星。然正照不如拱照，
 *    合照不如夹。正照偏照之为祸福难，合照夹照之为祸福易。
 *    何谓正照？对宫是也。何谓合照？三合是也。何谓拱照？四正是也。
 *    何谓夹？前后是也。
 *    然夹宫虽恶，而本宫见吉星正坐，则亦可以福言。
 *    夹星虽善，而本宫见恶曜畢临，则可以凶论。」
 * （旧注释所引「深谷秘诀：夹照重于三方」在全语料库零命中，出处标注
 *  不实，已删；「夹照重于三方」精神与「合照不如夹」一致但换锚为《全书》原文。）
 *
 * 夹照：某宫位前后两宫（邻宫）对该宫的夹辅影响
 * - 前宫（地支顺行下一宫）与后宫（地支逆行上一宫）形成夹照
 * - 夹照权重 > 三方四正权重（「合照不如夹」）
 * - 三方吉而夹照凶 → 格局降级
 * - 夹照吉而三方凶 → 仍有吉力
 * - ★本宫坐星翻转规则（《全书》明文）：夹宫虽恶而本宫吉星正坐 → 可以福言
 *   （夹凶力减半）；夹星虽善而本宫恶曜临 → 可以凶论（夹吉力减半）
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { BRIGHTNESS_TABLE, BRIGHTNESS_SCORES_7 } from "./ziwei_stars.ts";
import { getSanFangSiZheng, getDuiGong, PALACE_NAMES } from "./ziwei_palace_config.ts";

// ============================================================================
// 接口定义
// ============================================================================

/** 宫位信息摘要 */
export interface PalaceInfo {
  index: number;
  name: string;
  dizhi: string;
  mainStars: string[];
  auxStars: string[];
  shaStars: string[];
  sihua: string[];
  brightness: string;
}

/** 影响力评估 */
export interface InfluenceEffect {
  score: number;          // 影响力分值 (-100 ~ 100)
  stars: string[];        // 参与影响的星曜
  analysis: string;       // 分析文本
  auspicious: boolean;    // 是否吉利
}

/** 夹照分析结果 */
export interface JiazhaoAnalysis {
  palace: string;               // 分析的宫位名
  palaceIndex: number;          // 宫位索引
  frontPalace: PalaceInfo;      // 前宫（顺时针下一宫 = 夹照前）
  backPalace: PalaceInfo;       // 后宫（逆时针上一宫 = 夹照后）
  jiazhaoEffect: InfluenceEffect;   // 夹照影响力
  sanfangEffect: InfluenceEffect;   // 三方四正影响力
  dominant: 'jiazhao' | 'sanfang' | 'balanced';  // 夹照 vs 三方对比
  combinedScore: number;        // 综合分值
  summary: string;              // 综合批断
}

// ============================================================================
// 星曜吉凶判定
// ============================================================================

/** 吉星集合 */
const AUSPICIOUS_STARS = new Set([
  '左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存', '天马',
]);

/** 煞星集合 */
const SHA_STARS = new Set([
  '擎羊', '陀罗', '火星', '铃星', '地空', '地劫',
]);

/** 四化吉凶 */
const SIHUA_AUSPICIOUS = new Set(['化禄', '化权', '化科']);

/** 主星亮度加分 */
function starBrightnessScore(starName: string, palaceIndex: number): number {
  return BRIGHTNESS_SCORES_7[BRIGHTNESS_TABLE[starName]?.[palaceIndex] ?? '平'] ?? 40;
}

// ============================================================================
// 影响力计算
// ============================================================================

/** 计算单个宫位对目标宫位的吉力贡献 */
function calcPalaceInfluence(palace: ZiweiPalace): { score: number; auspicious: boolean; stars: string[] } {
  let score = 0;
  const stars: string[] = [];

  // 主星亮度贡献
  for (const star of palace.mainStars) {
    const brightness = BRIGHTNESS_TABLE[star]?.[palace.index] ?? '平';
    // B3971：亮度查不到 ⇒ 该星不计夹照力（旧写法兜 40 等于 “平”，会在无据的情况下给/扣分）
    if (!Object.prototype.hasOwnProperty.call(BRIGHTNESS_SCORES_7, brightness)) continue;
    const bScore = BRIGHTNESS_SCORES_7[brightness];
    // 亮度越高，夹照力越强
    score += (bScore - 40) * 0.3; // 平=0, 庙=+18, 陷=-9
    stars.push(star);
  }

  // 辅星加分
  for (const star of palace.auxStars) {
    if (AUSPICIOUS_STARS.has(star)) {
      score += 6;
      stars.push(star);
    }
  }

  // 煞星扣分
  for (const star of palace.shaStars) {
    if (SHA_STARS.has(star)) {
      score -= 8;
      stars.push(star);
    }
  }

  // 四化修正
  for (const hua of palace.sihua) {
    if (SIHUA_AUSPICIOUS.has(hua)) {
      score += 5;
    } else if (hua === '化忌') {
      score -= 10;
    }
  }

  return { score: Math.round(score), auspicious: score > 0, stars };
}

/** 计算夹照影响力（前宫+后宫，含本宫坐星翻转——《全书》明文） */
function calcJiazhaoEffect(
  chart: ZiweiChart,
  palaceIndex: number,
): InfluenceEffect {
  const frontIdx = (palaceIndex + 1) % 12;
  const backIdx = (palaceIndex - 1 + 12) % 12;
  const frontPalace = chart.palaces[frontIdx];
  const backPalace = chart.palaces[backIdx];

  const frontInf = calcPalaceInfluence(frontPalace);
  const backInf = calcPalaceInfluence(backPalace);

  // 夹照综合 = 前后宫影响之和 × 1.2（权重加成；「合照不如夹」定性，
  // 1.2 系数古籍无数值明文，developer_note 近似权重）
  let rawScore = (frontInf.score + backInf.score) * 1.2;

  // ★本宫坐星翻转规则（《全书》明文）：
  //   「然夹宫虽恶，而本宫见吉星正坐，则亦可以福言。
  //     夹星虽善，而本宫见恶曜畢临，则可以凶论。」
  // 双凶夹 + 本宫吉坐 → 夹凶力减半（可以福言）；
  // 双吉夹 + 本宫凶坐 → 夹吉力减半（可以凶论）。
  // 单吉单凶夹不翻转（语料为双夹同性极端情形）。
  // 空宫/中性本宫（score=0）不触发。
  let flipNote = '';
  const ownPalace = chart.palaces[palaceIndex];
  const ownInf = calcPalaceInfluence(ownPalace);
  // 「本宫见吉星正坐」：主星坐守且无自坐重煞拖累（亮度分不扣）即成立；
  // 若仅依赖 ownInf.auspicious（>0）则平亮度主星正坐无法触发，过苛。
  const ownAuspiciousSeated = ownPalace.mainStars.length > 0 && ownInf.score >= 0;
  const ownMaleficSeated = ownInf.score < 0;
  if (!frontInf.auspicious && !backInf.auspicious && ownAuspiciousSeated) {
    rawScore *= 0.5;
    flipNote = '夹宫虽恶，本宫吉星正坐，可以福言（《全书》）';
  } else if (frontInf.auspicious && backInf.auspicious && ownMaleficSeated) {
    rawScore *= 0.5;
    flipNote = '夹星虽善，本宫恶曜畢临，可以凶论（《全书》）';
  }

  const score = Math.max(-100, Math.min(100, Math.round(rawScore)));
  const allStars = [...frontInf.stars, ...backInf.stars];
  const auspicious = score > 0;

  // 生成分析文本
  const frontName = frontPalace.name;
  const backName = backPalace.name;
  let analysis: string;
  if (frontInf.auspicious && backInf.auspicious) {
    analysis = flipNote
      ? `${frontName}、${backName}双吉夹照，${flipNote}`
      : `${frontName}、${backName}双吉夹照，辅弼有力，主宫得益`;
  } else if (!frontInf.auspicious && !backInf.auspicious) {
    analysis = flipNote
      ? `${frontName}、${backName}双煞夹照，${flipNote}`
      : `${frontName}、${backName}双煞夹照，前后受敌，主宫受损`;
  } else if (frontInf.auspicious) {
    analysis = `${frontName}吉照有力，${backName}稍弱，夹照偏吉`;
  } else {
    analysis = `${backName}吉照有力，${frontName}稍弱，夹照偏吉`;
  }

  return { score, stars: allStars, analysis, auspicious };
}

/** 计算三方四正影响力 */
function calcSanfangEffect(
  chart: ZiweiChart,
  palaceIndex: number,
): InfluenceEffect {
  const indices = getSanFangSiZheng(palaceIndex);
  // 排除本宫
  const otherIndices = indices.filter(i => i !== palaceIndex);

  let totalScore = 0;
  const allStars: string[] = [];

  for (const idx of otherIndices) {
    const palace = chart.palaces[idx];
    if (!palace) continue;
    const inf = calcPalaceInfluence(palace);
    totalScore += inf.score;
    allStars.push(...inf.stars);
  }

  // 三方四正权重为1.0（标准权重）
  const score = Math.max(-100, Math.min(100, Math.round(totalScore)));
  const auspicious = score > 0;

  const palaceNames = otherIndices.map(i => chart.palaces[i]?.name ?? '').filter(Boolean);
  let analysis: string;
  if (auspicious && score >= 20) {
    analysis = `三方四正${palaceNames.join('、')}吉星汇聚，拱照有力`;
  } else if (auspicious) {
    analysis = `三方四正${palaceNames.join('、')}略有助力`;
  } else if (score <= -20) {
    analysis = `三方四正${palaceNames.join('、')}煞星汇聚，冲破力强`;
  } else {
    analysis = `三方四正${palaceNames.join('、')}影响平淡`;
  }

  return { score, stars: allStars, analysis, auspicious };
}

// ============================================================================
// 综合分析与批断
// ============================================================================

/** 生成夹照 vs 三方的综合批断 */
function generateSummary(
  palaceName: string,
  jiazhao: InfluenceEffect,
  sanfang: InfluenceEffect,
  dominant: 'jiazhao' | 'sanfang' | 'balanced',
  combinedScore: number,
): string {
  const parts: string[] = [];

  parts.push(`【${palaceName}夹照分析】`); // B312：palaceName 已含「宫」，去叠字

  // 夹照与三方对比
  if (dominant === 'jiazhao') {
    parts.push(`夹照影响力(${jiazhao.score})强于三方(${sanfang.score})，以夹照为主`);
  } else if (dominant === 'sanfang') {
    parts.push(`三方影响力(${sanfang.score})强于夹照(${jiazhao.score})，但夹照仍有辅佐之功`);
  } else {
    parts.push(`夹照(${jiazhao.score})与三方(${sanfang.score})力量相当，综合论断`);
  }

  // 吉凶交叉判断（《紫微斗数全书》命垣总纲核心规则，B312 出处校勘）
  if (jiazhao.auspicious && !sanfang.auspicious) {
    parts.push('夹照吉而三方凶，仍有吉力，格局不因三方而降');
  } else if (!jiazhao.auspicious && sanfang.auspicious) {
    parts.push('三方吉而夹照凶，格局降级，夹照煞力拖累三方吉力');
  } else if (jiazhao.auspicious && sanfang.auspicious) {
    parts.push('夹照三方皆吉，内外兼修，格局上乘');
  } else {
    parts.push('夹照三方皆凶，内外受困，格局偏弱，需借对宫化解');
  }

  // 综合评分描述
  if (combinedScore >= 60) {
    parts.push(`综合分值${combinedScore}，宫位状态良好`);
  } else if (combinedScore >= 30) {
    parts.push(`综合分值${combinedScore}，宫位状态中等`);
  } else if (combinedScore >= 0) {
    parts.push(`综合分值${combinedScore}，宫位状态偏弱`);
  } else {
    parts.push(`综合分值${combinedScore}，宫位状态不佳，需防变动`);
  }

  return parts.join('。') + '。';
}

// ============================================================================
// 主分析函数
// ============================================================================

/**
 * 分析指定宫位的夹照权重
 *
 * @param chart 紫微斗数命盘
 * @param palaceIndex 宫位索引(0-11)
 * @returns 夹照分析结果
 */
export function analyzeJiazhao(chart: ZiweiChart, palaceIndex: number): JiazhaoAnalysis {
  const palace = chart.palaces[palaceIndex];
  const frontIdx = (palaceIndex + 1) % 12;
  const backIdx = (palaceIndex - 1 + 12) % 12;

  const frontPalace: PalaceInfo = {
    index: frontIdx,
    name: chart.palaces[frontIdx].name,
    dizhi: chart.palaces[frontIdx].dizhi,
    mainStars: [...chart.palaces[frontIdx].mainStars],
    auxStars: [...chart.palaces[frontIdx].auxStars],
    shaStars: [...chart.palaces[frontIdx].shaStars],
    sihua: [...chart.palaces[frontIdx].sihua],
    brightness: chart.palaces[frontIdx].brightness,
  };

  const backPalace: PalaceInfo = {
    index: backIdx,
    name: chart.palaces[backIdx].name,
    dizhi: chart.palaces[backIdx].dizhi,
    mainStars: [...chart.palaces[backIdx].mainStars],
    auxStars: [...chart.palaces[backIdx].auxStars],
    shaStars: [...chart.palaces[backIdx].shaStars],
    sihua: [...chart.palaces[backIdx].sihua],
    brightness: chart.palaces[backIdx].brightness,
  };

  // 计算夹照影响力
  const jiazhaoEffect = calcJiazhaoEffect(chart, palaceIndex);

  // 计算三方四正影响力
  const sanfangEffect = calcSanfangEffect(chart, palaceIndex);

  // 对比：夹照 vs 三方
  const absDiff = Math.abs(jiazhaoEffect.score - sanfangEffect.score);
  let dominant: 'jiazhao' | 'sanfang' | 'balanced';
  if (absDiff <= 8) {
    dominant = 'balanced';
  } else if (Math.abs(jiazhaoEffect.score) > Math.abs(sanfangEffect.score)) {
    dominant = 'jiazhao';
  } else {
    dominant = 'sanfang';
  }

  // 综合分值 = 夹照×0.55 + 三方×0.45（夹照权重更高）
  const combinedScore = Math.max(-100, Math.min(100, Math.round(
    jiazhaoEffect.score * 0.55 + sanfangEffect.score * 0.45
  )));

  // 生成批断
  const summary = generateSummary(
    palace.name, jiazhaoEffect, sanfangEffect, dominant, combinedScore
  );

  return {
    palace: palace.name,
    palaceIndex,
    frontPalace: frontPalace,
    backPalace: backPalace,
    jiazhaoEffect,
    sanfangEffect,
    dominant,
    combinedScore,
    summary,
  };
}

/**
 * 分析命盘全部十二宫的夹照权重
 *
 * @param chart 紫微斗数命盘
 * @returns 十二宫夹照分析结果数组
 */
export function analyzeAllJiazhao(chart: ZiweiChart): JiazhaoAnalysis[] {
  const results: JiazhaoAnalysis[] = [];
  for (let i = 0; i < 12; i++) {
    results.push(analyzeJiazhao(chart, i));
  }
  return results;
}

/**
 * 获取关键宫位的夹照分析（命宫、财帛、官禄、夫妻）
 *
 * @param chart 紫微斗数命盘
 * @returns 关键宫位夹照分析
 */
export function analyzeKeyJiazhao(chart: ZiweiChart): JiazhaoAnalysis[] {
  const keyNames = ['命宫', '财帛', '官禄', '夫妻'];
  const results: JiazhaoAnalysis[] = [];
  for (const name of keyNames) {
    const palace = chart.palaces.find(p => p.name === name);
    if (palace) {
      results.push(analyzeJiazhao(chart, palace.index));
    }
  }
  return results;
}

/**
 * 获取夹照分析摘要
 *
 * @param chart 紫微斗数命盘
 * @returns 夹照摘要文本
 */
export function getJiazhaoSummary(chart: ZiweiChart): string {
  const all = analyzeAllJiazhao(chart);
  const keyPalaces = all.filter(a => ['命宫', '财帛', '官禄'].includes(a.palace));

  const parts: string[] = ['【夹照权重分析（《紫微斗数全书》命垣总纲）】'];

  // 命宫夹照
  const mingAnalysis = keyPalaces.find(a => a.palace === '命宫');
  if (mingAnalysis) {
    parts.push(`命宫：${mingAnalysis.dominant === 'jiazhao' ? '夹照主导' : mingAnalysis.dominant === 'sanfang' ? '三方主导' : '夹照三方均衡'}，综合${mingAnalysis.combinedScore}分`);
    if (mingAnalysis.jiazhaoEffect.auspicious !== mingAnalysis.sanfangEffect.auspicious) {
      parts.push(mingAnalysis.jiazhaoEffect.auspicious ? '夹照吉三方凶，仍有吉力' : '三方吉夹照凶，格局降级');
    }
  }

  // 关键宫位对比
  for (const analysis of keyPalaces) {
    if (analysis.palace === '命宫') continue;
    const jz = analysis.jiazhaoEffect;
    const sf = analysis.sanfangEffect;
    parts.push(`${analysis.palace}宫：夹照${jz.score}/三方${sf.score}，${analysis.dominant === 'jiazhao' ? '夹照为重' : '三方为重'}`);
  }

  return parts.join('；') + '。';
}

/**
 * 夹照对格局的修正建议
 *
 * 根据《紫微斗数全书》「合照不如夹」的原则（B312 出处校勘），
 * 对已检测到的格局进行夹照修正评估。
 *
 * @param chart 紫微斗数命盘
 * @returns 修正建议列表
 */
export function getJiazhaoPatternModifiers(chart: ZiweiChart): {
  palace: string;
  modifier: string;
  scoreDelta: number;
}[] {
  const modifiers: { palace: string; modifier: string; scoreDelta: number }[] = [];
  const keyNames = ['命宫', '财帛', '官禄', '夫妻'];

  for (const name of keyNames) {
    const palace = chart.palaces.find(p => p.name === name);
    if (!palace) continue;

    const analysis = analyzeJiazhao(chart, palace.index);

    // 夹照吉而三方凶 → 格局提升
    if (analysis.jiazhaoEffect.auspicious && !analysis.sanfangEffect.auspicious) {
      modifiers.push({
        palace: name,
        modifier: '夹照吉救三方，格局提升',
        scoreDelta: Math.abs(analysis.jiazhaoEffect.score) * 0.3,
      });
    }
    // 夹照凶而三方吉 → 格局降级
    else if (!analysis.jiazhaoEffect.auspicious && analysis.sanfangEffect.auspicious) {
      modifiers.push({
        palace: name,
        modifier: '夹照凶拖累三方，格局降级',
        scoreDelta: -Math.abs(analysis.jiazhaoEffect.score) * 0.3,
      });
    }
    // 双凶
    else if (!analysis.jiazhaoEffect.auspicious && !analysis.sanfangEffect.auspicious) {
      modifiers.push({
        palace: name,
        modifier: '夹照三方皆凶，需借对宫化解',
        scoreDelta: analysis.combinedScore * 0.2,
      });
    }
  }

  return modifiers;
}
