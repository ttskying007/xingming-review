/**
 * 果老星宗（七政四余）古籍条文接线模块（Phase C 遗留补建；B319 死接线修复）
 *
 * 从 AstroChart 提取盘面特征，交由 classic_rule_engine 匹配 guolao_passages 输出证据链。
 * 净调整以 classicAdjustment 附加于年评分结果对象（不改既有评分键，回归安全）。
 *
 * ★B319 实锤修复（死接线）：旧 extractGuolaoFeatures 仅产出 4 类宫位/度主标签
 * （命宫X/命度主X/命宫主X/身宫主X），而 GUOLAO_RULES 15 条 triggers（命主得地/
 * 恩星守命/月孛会月/日月并明/罗计守命/命身相生等）与之零交集——探针全枚举
 * （12 宫名×13 星名）0 条可计分证据，netAdjustment 恒 0，qizheng_year_score
 * Phase C ±5 限幅接线永不生效。guolao_passages.ts 内注释亦明言 triggers
 * 对应 qizheng_classic_link.extractQizhengFeatures 产出的特征标签。
 * 修复：特征提取委托 qizheng_classic_link.extractQizhengFeatures（完整实现：
 * 命主强弱/恩用仇难临命/四余守命/日月明暗/命身相生/七强宫等），
 * 本模块保留独立入口供流年评分链调用。
 */

import type { AstroChart } from '../types.ts';
import { guolaoPassages } from '../classics/guolao_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from '../common/classic_rule_engine.ts';
import { extractQizhengFeatures } from './qizheng_classic_link.ts';

/** 从星盘提取古籍规则触发特征（B319：委托完整特征实现，单一事实源） */
export function extractGuolaoFeatures(chart: AstroChart): string[] {
  return extractQizhengFeatures(chart);
}

export interface GuolaoClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：星盘 → 古籍证据链 */
export function evaluateGuolaoClassics(chart: AstroChart): GuolaoClassicResult {
  const features = extractGuolaoFeatures(chart);
  const evidences = evaluateClassicRules(guolaoPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
