/**
 * 九星峰形分类 — 《撼龙经》查形核心落地
 *
 * 杨筠松《撼龙经》以北斗九星喻山峰形体：
 *   贪狼（木）尖圆挺拔如笋 / 巨门（土）方正如屏如几 / 禄存（土）顶圆脚拖如鼓
 *   文曲（水）波浪蛇行连绵 / 廉贞（火）石棱高耸带尖裂 / 武曲（金）圆顶如钟如釜
 *   破军（金）破碎尖斜如走旗 / 左辅（土）低圆如幞头 / 右弼（水）隐曜无峰
 * 吉凶："贪巨武辅弼为吉，破禄廉文为凶"；凶星亦有用处（廉贞作祖为权星）。
 *
 * DEM 量化指标（以峰顶为中心，两圈采样）：
 *   relHeight   相对高差（峰顶-周边均值）
 *   topFlat     顶部平坦率（近圈高差 / 远圈高差，低=顶平）
 *   steepness   远圈平均坡度比（高差/水平距）
 *   asymmetry   8 向高差不对称度（max-min 归一）
 *   raggedness  远圈相邻方向高差跳变（破碎度）
 */

import type { DEMGrid } from './terrain';
import { getElevation } from './terrain';

export interface NineStarPeak {
  /** 九星名（贪狼/巨门/禄存/文曲/廉贞/武曲/破军/左辅/右弼） */
  star: string;
  /** 五行属性 */
  wuxing: '木' | '土' | '水' | '火' | '金';
  /** 吉凶（吉星：贪巨武辅弼；凶星：破禄廉文） */
  auspicious: boolean;
  /** 古籍描述 */
  description: string;
  /** 分类置信度 0~1（形态特征匹配强度） */
  confidence: number;
  /** M2-T2.1：相对高差（峰顶-周边均值） */
  relHeight?: number;
  /** M2-T2.1：顶部平坦率（近圈/远圈高差比，低=顶平，巨门） */
  topFlat?: number;
  /** M2-T2.1：远圈平均坡度比（高差/水平距） */
  steepness?: number;
  /** M2-T2.1：8 向高差不对称度 0~1（破军/禄存特征） */
  asymmetry?: number;
  /** M2-T2.1：远圈相邻方向高差跳变均值/体量（破碎度） */
  raggedness?: number;
}

const STAR_META: Record<string, { wuxing: NineStarPeak['wuxing']; auspicious: boolean; description: string }> = {
  '贪狼': { wuxing: '木', auspicious: true, description: '尖圆挺拔如出土之笋，主文贵。《撼龙经》"贪狼顿笏耸前朝"' },
  '巨门': { wuxing: '土', auspicious: true, description: '方正如屏如几案，主财禄。《撼龙经》"巨门端方最为贵"' },
  '禄存': { wuxing: '土', auspicious: false, description: '顶圆脚拖曳如鼓，形浊。《撼龙经》"禄存之形如顿鼓"' },
  '文曲': { wuxing: '水', auspicious: false, description: '波浪蛇行低缓连绵，气弱。《撼龙经》"文曲正形蛇行样"' },
  '廉贞': { wuxing: '火', auspicious: false, description: '石棱高耸带尖裂，作祖山则为权星。《撼龙经》"廉贞如何号独火"' },
  '武曲': { wuxing: '金', auspicious: true, description: '圆顶如钟如釜，主武贵财富。《撼龙经》"武曲端严富且贵"' },
  '破军': { wuxing: '金', auspicious: false, description: '破碎尖斜如走旗，主刑煞。《撼龙经》"破军星峰如走旗"' },
  '左辅': { wuxing: '土', auspicious: true, description: '低圆如幞头，护卫贵器。《撼龙经》"左辅正形如幞头"' },
  '右弼': { wuxing: '水', auspicious: true, description: '隐曜无峰、脉隐平地，善藏。《撼龙经》"右弼一星本无形"' },
};

const DIRS: Array<[number, number]> = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

/**
 * 九星峰形分类（DEM 形态特征 → 九星）
 * @param dem      DEM 网格
 * @param peakGrid 峰顶网格坐标 [col, row]
 * @returns 分类结果；峰顶高程无效时返回 null
 */
export function classifyNineStarPeak(
  dem: DEMGrid,
  peakGrid: [number, number],
): NineStarPeak | null {
  const [pc, pr] = peakGrid;
  const peakElev = getElevation(dem, pc, pr);
  if (isNaN(peakElev)) return null;

  // 两圈采样：近圈（~2格）看顶形，远圈（~5格）看体势
  const nearStep = 2;
  const farStep = 5;
  const nearDiffs: number[] = [];
  const farDiffs: number[] = [];
  for (const [dc, dr] of DIRS) {
    const en = getElevation(dem, pc + dc * nearStep, pr + dr * nearStep);
    const ef = getElevation(dem, pc + dc * farStep, pr + dr * farStep);
    nearDiffs.push(isNaN(en) ? 0 : peakElev - en);
    farDiffs.push(isNaN(ef) ? 0 : peakElev - ef);
  }
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const nearAvg = avg(nearDiffs);
  const farAvg = avg(farDiffs);
  const farMax = Math.max(...farDiffs);
  const farMin = Math.min(...farDiffs);

  // 特征指标
  const relHeight = farAvg;                                        // 体量
  const topFlat = farAvg > 1 ? nearAvg / farAvg : 0;               // 低=顶平（巨门），高=顶尖（贪狼）
  const steepness = farAvg / (farStep * dem.resolution);           // 坡度比
  const asymmetry = farMax > 1 ? (farMax - farMin) / farMax : 0;   // 偏斜（破军/禄存）
  // 破碎度：远圈相邻方向高差跳变均值 / 体量
  let jump = 0;
  for (let i = 0; i < farDiffs.length; i++) {
    jump += Math.abs(farDiffs[i] - farDiffs[(i + 1) % farDiffs.length]);
  }
  const raggedness = farAvg > 1 ? jump / farDiffs.length / farAvg : 0;

  // 规则判定（从特异形到一般形，置信度按主特征强度）
  let star: string;
  let confidence: number;

  if (relHeight < 3) {
    // 几乎无峰 → 右弼（隐曜）
    star = '右弼';
    confidence = 0.7;
  } else if (relHeight < 12 && topFlat < 0.45 && raggedness < 0.5) {
    // 低矮圆润 → 左辅（幞头）
    star = '左辅';
    confidence = 0.65;
  } else if (raggedness > 0.75 && asymmetry > 0.6) {
    // 破碎且偏斜 → 破军（走旗）
    star = '破军';
    confidence = Math.min(1, 0.5 + raggedness * 0.4);
  } else if (steepness > 0.45 && topFlat > 0.55 && relHeight > 60) {
    // 高大陡峭顶尖带裂 → 廉贞（独火）
    star = '廉贞';
    confidence = Math.min(1, 0.5 + steepness * 0.6);
  } else if (topFlat > 0.6 && steepness > 0.2) {
    // 顶尖坡陡而对称 → 贪狼（尖笋）
    star = '贪狼';
    confidence = Math.min(1, 0.45 + topFlat * 0.5);
  } else if (topFlat < 0.35 && relHeight > 15 && asymmetry < 0.55) {
    // 顶平方正 → 巨门（屏几）
    star = '巨门';
    confidence = Math.min(1, 0.5 + (0.35 - topFlat));
  } else if (asymmetry > 0.55 && topFlat < 0.5) {
    // 顶圆脚拖（不对称拖脚） → 禄存（顿鼓）
    star = '禄存';
    confidence = 0.55;
  } else if (steepness < 0.12 && relHeight < 25) {
    // 低缓波状连绵 → 文曲（蛇行）
    star = '文曲';
    confidence = 0.55;
  } else {
    // 圆顶中坡对称 → 武曲（钟釜）
    star = '武曲';
    confidence = 0.5;
  }

  const meta = STAR_META[star];
  return {
    star, ...meta,
    confidence: Math.round(confidence * 100) / 100,
    relHeight, topFlat, steepness, asymmetry, raggedness,
  };
}

/**
 * 九星吉凶对砂山/朝案评分的调整分（-8 ~ +8）
 * 吉星按置信度加分；凶星减分；廉贞在祖山位（isAncestor）反转为权星加分
 */
export function nineStarScoreAdjust(peak: NineStarPeak, isAncestor = false): number {
  if (peak.star === '廉贞' && isAncestor) return Math.round(6 * peak.confidence);
  const base = peak.auspicious ? 8 : -8;
  return Math.round(base * peak.confidence);
}
