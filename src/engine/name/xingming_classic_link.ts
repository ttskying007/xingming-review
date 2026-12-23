/**
 * 姓名学古籍条文接线模块（W5.2）
 *
 * 从 NameAnalysisResult 提取五格吉凶/三才配置/用神匹配/特殊数理特征标签，
 * 交由通用 classic_rule_engine 匹配 xingming_passages 条文，输出证据链。
 * 仅用于面板展示，不修改姓名分析引擎评分。
 */

import type { NameAnalysisResult, GeResult } from './name_analysis_engine.ts';
import xingmingPassages from '../classics/xingming_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from '../common/classic_rule_engine.ts';

// 首领之数（xm_sl_024）与旧说女命过刚之数（xm_sl_018）
const LEADER_NUMBERS = [3, 16, 21, 23, 31, 33, 39];
const FEMALE_STRONG_NUMBERS = [21, 23, 29, 33, 39];

/** 单格吉凶 → 特征标签（half 平数不产特征） */
function geLuckFeature(label: string, ge: GeResult): string | null {
  switch (ge.luck) {
    case 'great_luck': return `${label}大吉`;
    case 'luck': return `${label}吉`;
    case 'bad': return `${label}凶`;
    case 'great_bad': return `${label}大凶`;
    default: return null;
  }
}

/** 从姓名分析结果提取古籍规则触发特征 */
export function extractXingmingFeatures(result: NameAnalysisResult): string[] {
  const feats: string[] = [];
  const { wuge, input } = result;
  for (const [label, ge] of [['人格', wuge.renGe], ['地格', wuge.diGe], ['总格', wuge.zongGe]] as const) {
    const f = geLuckFeature(label, ge);
    if (f) feats.push(f);
  }
  if (wuge.sanCai.luck === 'great_luck' || wuge.sanCai.luck === 'luck') feats.push('三才吉配');
  if (wuge.sanCai.luck === 'bad' || wuge.sanCai.luck === 'great_bad') feats.push('三才凶配');
  if (input.baziYongShen && input.baziYongShen.length > 0) {
    if (wuge.yongShenMatch >= 70) feats.push('用神相配');
    else if (wuge.yongShenMatch <= 30) feats.push('用神相悖');
  }
  if (LEADER_NUMBERS.includes(wuge.renGe.math)) feats.push('首领数');
  if (
    input.gender === 'female' &&
    (FEMALE_STRONG_NUMBERS.includes(wuge.renGe.math) || FEMALE_STRONG_NUMBERS.includes(wuge.zongGe.math))
  ) {
    feats.push('女命过刚之数');
  }
  return Array.from(new Set(feats));
}

export interface XingmingClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：姓名分析结果 → 古籍证据链 */
export function evaluateXingmingClassics(result: NameAnalysisResult): XingmingClassicResult {
  const features = extractXingmingFeatures(result);
  const evidences = evaluateClassicRules(xingmingPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
