/**
 * 六爻 ↔ 古籍条文接线（W5.2）
 *
 * 从 LiuyaoChart 提取特征标签，交由通用 classic_rule_engine 匹配
 * 《卜筮正宗·黄金策》《增删卜易》条文，产出"古籍依据"证据链。
 */

import type { LiuyaoChart } from './liuyao_engine';
import { liuyaoPassages } from '../classics/liuyao_passages';
import { evaluateClassicRules, sumClassicAdjustment, type ClassicEvidence } from '../common/classic_rule_engine';

/** 从排盘结果提取条文触发特征标签 */
export function extractLiuyaoFeatures(chart: LiuyaoChart): string[] {
  const features: string[] = [];
  const lines = chart.yaoLines;

  const shi = lines.find(y => y.isShiYao);
  const ying = lines.find(y => y.isYingYao);
  if (shi?.isKongWang) features.push('世空');
  if (shi?.isKongWang && ying?.isKongWang) features.push('世应俱空');

  if (lines.some(y => y.isYuePo)) features.push('月破');
  if (lines.some(y => y.isKongWang)) features.push('旬空');
  // 暗动：静爻被日辰冲
  if (lines.some(y => y.isRiChong && !y.isDong)) features.push('暗动');

  const dongLines = lines.filter(y => y.isDong);
  if (dongLines.length === 1) features.push('独发');
  if (dongLines.length >= 4) features.push('乱动');

  // 动爻六亲/六神
  for (const y of dongLines) {
    features.push(`${y.liuQin}动`);
    features.push(`${y.liuShen}动`);
    features.push(y.liuQin);
    features.push(y.liuShen);
  }

  // 其它关键词通道（供纯引文匹配）
  if (chart.bianHexagram) features.push('动变');
  if (dongLines.length === 0) features.push('六爻安静');

  return [...new Set(features)];
}

/** 六爻古籍依据评估结果 */
export interface LiuyaoClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：排盘 → 古籍证据链 */
export function evaluateLiuyaoClassics(chart: LiuyaoChart): LiuyaoClassicResult {
  const features = extractLiuyaoFeatures(chart);
  const evidences = evaluateClassicRules(liuyaoPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
