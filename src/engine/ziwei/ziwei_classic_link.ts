/**
 * 紫微斗数古籍条文接线模块（W5.2）
 *
 * 从 ZiweiChart 提取格局名（detectPatterns，含破格过滤）与命宫主星特征，
 * 交由通用 classic_rule_engine 匹配 ziwei_passages 赋文条文，输出证据链。
 * 仅用于面板展示，不修改紫微引擎评分。
 */

import type { ZiweiChart } from './ziwei_engine.ts';
import { detectPatterns } from './ziwei_patterns.ts';
import ziweiPassages from '../classics/ziwei_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from '../common/classic_rule_engine.ts';

/** 从紫微命盘提取古籍规则触发特征 */
export function extractZiweiFeatures(chart: ZiweiChart): string[] {
  const feats: string[] = [];
  // 格局名直接作特征（破格且未救应者跳过，避免以破格套吉断）
  for (const p of detectPatterns(chart)) {
    if (p.broken && !p.rescued) continue;
    feats.push(p.name);
  }
  // 命宫主星特征（如'命宫紫微'）
  const mingPalace = chart.palaces.find((p) => p.name === '命宫');
  if (mingPalace) {
    for (const star of mingPalace.mainStars) feats.push(`命宫${star}`);
  }
  // B1380：引文召回扩充——317 条赋文 keywords 以星曜名为主（星曜词次 225/759，
  // 擎羊14/紫微14/太阴13/太阳11/禄存10/左辅10…），旧特征池仅命宫主星 2 星，
  // 六命例扫描仅召回 19/317 条（6%）。补充全盘星名特征（主星/辅星/煞星去重，
  // 供 citation 关键词匹配；citation 零评分仅引文展示，不改动盘面分数）：
  for (const palace of chart.palaces) {
    for (const s of palace.mainStars) feats.push(s);
    for (const s of palace.auxStars) feats.push(s);
    for (const s of palace.shaStars) feats.push(s);
  }
  // 宫位特征（'午宫'/'子宫'，命中「太阳居午，谓之日丽中天」/「太阴居子，水澄桂萼」类宫位 keywords；
  // 仅命宫+身宫两宫，避免十二宫全量噪声）：
  const shenPalace = chart.palaces.find((p) => p.name === '身宫');
  for (const pal of [mingPalace, shenPalace]) {
    if (pal?.dizhi) feats.push(`${pal.dizhi}宫`);
  }
  return Array.from(new Set(feats));
}

export interface ZiweiClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：紫微命盘 → 古籍证据链 */
export function evaluateZiweiClassics(chart: ZiweiChart): ZiweiClassicResult {
  const features = extractZiweiFeatures(chart);
  const evidences = evaluateClassicRules(ziweiPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
