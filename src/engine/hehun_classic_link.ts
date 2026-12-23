/**
 * 合婚古籍条文接线模块（W5.2）
 *
 * 从 SynastryResult（双人合盘结果）与双方生年提取合婚特征标签，
 * 交由通用 classic_rule_engine 匹配 hehun_passages 条文，输出证据链。
 * 仅用于面板展示，不修改合盘引擎评分。
 */

import type { SynastryResult } from './synastry_engine.ts';
import hehunPassages from './classics/hehun_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from './common/classic_rule_engine.ts';

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

/** 生年→年支（立春分界忽略，按公历年近似，仅用于属相粗判） */
function yearBranch(year: number): string {
  return BRANCHES[((year - 4) % 12 + 12) % 12];
}

const LIUHE_PAIRS: Array<[string, string]> = [
  ['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未'],
];
const LIUHAI_PAIRS: Array<[string, string]> = [
  ['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌'],
];
const SANHE_GROUPS = [['申', '子', '辰'], ['寅', '午', '戌'], ['巳', '酉', '丑'], ['亥', '卯', '未']];
const XING_PAIRS: Array<[string, string]> = [
  ['寅', '巳'], ['巳', '申'], ['寅', '申'], ['丑', '戌'], ['戌', '未'], ['丑', '未'], ['子', '卯'],
];
const SELF_XING = ['辰', '午', '酉', '亥'];

function pairIn(pairs: Array<[string, string]>, a: string, b: string): boolean {
  return pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** 双方年支属相关系特征 */
function zodiacFeatures(y1: number, y2: number): string[] {
  const a = yearBranch(y1);
  const b = yearBranch(y2);
  const feats: string[] = [];
  if (pairIn(LIUHE_PAIRS, a, b)) feats.push('属相六合');
  if (SANHE_GROUPS.some((g) => g.includes(a) && g.includes(b) && a !== b)) feats.push('属相三合');
  if ((BRANCHES.indexOf(a as typeof BRANCHES[number]) + 6) % 12 === BRANCHES.indexOf(b as typeof BRANCHES[number])) feats.push('属相六冲');
  if (pairIn(LIUHAI_PAIRS, a, b)) feats.push('属相六害');
  if (pairIn(XING_PAIRS, a, b)) feats.push('属相相刑');
  if (a === b && SELF_XING.includes(a)) feats.push('属相自刑');
  return feats;
}

/** 从合盘结果提取古籍规则触发特征 */
export function extractHehunFeatures(result: SynastryResult, year1?: number, year2?: number): string[] {
  const feats: string[] = [];
  const bz = result.baziSynastry;
  if (bz.dayMasterRelation.includes('相合')) feats.push('天干五合');
  if (bz.dayMasterRelation.includes('相冲')) feats.push('日主相冲');
  if (bz.naYinMatch.includes('相生')) feats.push('纳音相生');
  if (bz.naYinMatch.includes('相克')) feats.push('纳音相克');
  if (bz.naYinMatch.includes('比和')) feats.push('纳音比和');
  if (bz.yongShenComplement) feats.push('用神互补');
  for (const item of bz.sixClashes) {
    if (item.includes('冲')) feats.push('六冲');
    if (item.includes('害')) feats.push('六害');
    if (item.includes('破')) feats.push('相破');
  }
  if (year1 && year2) feats.push(...zodiacFeatures(year1, year2));
  return Array.from(new Set(feats));
}

export interface HehunClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：合盘结果 → 古籍证据链 */
export function evaluateHehunClassics(result: SynastryResult, year1?: number, year2?: number): HehunClassicResult {
  const features = extractHehunFeatures(result, year1, year2);
  const evidences = evaluateClassicRules(hehunPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
