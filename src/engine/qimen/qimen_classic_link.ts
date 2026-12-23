/**
 * 奇门古籍条文接线模块（W5.2）
 *
 * 从 QimenChart（含 detectQimenPatterns 格局判定）提取盘面特征标签，
 * 交由通用 classic_rule_engine 匹配 qimen_passages 条文，输出证据链。
 * 仅用于面板展示，不修改排盘引擎输出。
 */

import { detectQimenPatterns, type QimenChart } from './qimen_engine';
import qimenPassages from '../classics/qimen_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from '../common/classic_rule_engine.ts';

const AUSPICIOUS_DOORS = ['开门', '休门', '生门'];
const INAUSPICIOUS_DOORS = ['死门', '惊门', '伤门'];

/** 从奇门盘提取古籍规则触发特征 */
export function extractQimenFeatures(chart: QimenChart): string[] {
  const feats: string[] = [];
  // 格局名（青龙返首/飞鸟跌穴/天遁/白虎猖狂/大格/门迫…）
  for (const pattern of detectQimenPatterns(chart)) {
    if (pattern.name.startsWith('门迫')) feats.push('门迫');
    else feats.push(pattern.name);
  }
  // 值使门吉凶
  const zhiShiDoor = AUSPICIOUS_DOORS.find((d) => chart.zhiShi.includes(d.charAt(0)))
    ?? INAUSPICIOUS_DOORS.find((d) => chart.zhiShi.includes(d.charAt(0)));
  if (zhiShiDoor && AUSPICIOUS_DOORS.includes(zhiShiDoor)) feats.push('得三吉门');
  if (zhiShiDoor && INAUSPICIOUS_DOORS.includes(zhiShiDoor)) feats.push('凶门当值');
  return Array.from(new Set(feats));
}

export interface QimenClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：奇门盘 → 古籍证据链 */
export function evaluateQimenClassics(chart: QimenChart): QimenClassicResult {
  const features = extractQimenFeatures(chart);
  const evidences = evaluateClassicRules(qimenPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
