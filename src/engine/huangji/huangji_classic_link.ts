/**
 * 皇极经世古籍条文接线模块（W5.2）
 *
 * 从 HuangjiResult 提取卦象/消长/元会运世特征标签，
 * 交由通用 classic_rule_engine 匹配 huangji_passages 条文，输出证据链。
 * 仅用于面板展示，不修改皇极引擎评分。
 */

import type { HuangjiResult } from './huangji_engine.ts';
import huangjiPassages from '../classics/huangji_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from '../common/classic_rule_engine.ts';

/** 从皇极推算结果提取古籍规则触发特征 */
export function extractHuangjiFeatures(result: HuangjiResult): string[] {
  const feats: string[] = [];
  // 卦名特征（如'本命卦山地剥'）
  if (result.natalGua) feats.push(`本命卦${result.natalGua}`);
  if (result.annualGua) feats.push(`值年卦${result.annualGua}`);
  // 剥复夬姤：治乱之几（hj_xt_013 未然之防）
  const guaNames = `${result.natalGua ?? ''}|${result.annualGua ?? ''}`;
  if (guaNames.includes('剥') || guaNames.includes('复')) feats.push('剥复');
  if (guaNames.includes('夬') || guaNames.includes('姤')) feats.push('夬姤');
  // 上下卦与变爻
  if (result.upperTrigram) feats.push(`上卦${result.upperTrigram}`);
  if (result.lowerTrigram) feats.push(`下卦${result.lowerTrigram}`);
  if (result.bianYao >= 1) feats.push(`变爻${result.bianYao}`);
  // 元会运世/天运
  if (result.cosmicCycle) feats.push('元会运世');
  if (result.worldFortune) feats.push('天时人事');
  // 阴阳消长（本命/值年）
  for (const yy of [result.natalYinyang, result.annualYinyang]) {
    if (!yy) continue;
    feats.push(yy.balance);
    if (yy.balance === '阳极转阴' || yy.balance === '阴极转阳') feats.push('消长');
  }
  // 卦变分析
  if (result.guaBian) feats.push('卦变');
  return Array.from(new Set(feats));
}

export interface HuangjiClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：皇极推算结果 → 古籍证据链 */
export function evaluateHuangjiClassics(result: HuangjiResult): HuangjiClassicResult {
  const features = extractHuangjiFeatures(result);
  const evidences = evaluateClassicRules(huangjiPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
