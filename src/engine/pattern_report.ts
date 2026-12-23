/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 星盘格局综合报告引擎
 *
 * 整合七政四余（果老格局）+ 紫微斗数格局 + 八字格局，
 * 输出跨系统格局综合评级与互格分析。
 */

import type {
  FullXMSYReport,
  DetectedGuolaoPattern,
  PatternMatch,
  AstroChart,
} from "./types.ts";
import type { ZiweiChart } from "./ziwei/index.ts";
import { detectPatterns as detectZiweiPatterns } from "./ziwei/index.ts";
import type { DetectedPattern as ZiweiDetectedPattern } from "./ziwei/index.ts";
import type { BaziChart } from "./bazi/bazi_engine.ts";
import type { BaziScoring } from "./bazi/bazi_scoring.ts";
import { detectBaziPatterns } from "./bazi/bazi_patterns.ts";
import type { DetectedBaziPattern } from "./bazi/bazi_patterns.ts";
import { normalizePatternScores } from "./pattern_score_normalize.ts";

// ══════════════════════════════════════════════
// 接口定义
// ══════════════════════════════════════════════

export type PatternSystem = "七政四余" | "紫微斗数" | "八字";
export type PatternLevel = "上格" | "中格" | "下格" | "特殊";
export type CrossInteraction = "增强" | "削弱" | "无影响";

export interface ActivePatternEntry {
  system: PatternSystem;
  name: string;
  level: PatternLevel;
  conditions_met: string[];
  description: string;
  score: number;
}

export interface BrokenPatternEntry {
  name: string;
  breakReason: string;
}

export interface CrossPatternEntry {
  pattern1: string;
  pattern2: string;
  interaction: CrossInteraction;
  analysis: string;
}

export interface PatternReport {
  /** 成格列表 */
  activePatterns: ActivePatternEntry[];

  /** 破格列表 */
  brokenPatterns: BrokenPatternEntry[];

  /** 互格（不同系统间的格局互动） */
  crossPatterns: CrossPatternEntry[];

  /** 综合格局评级 */
  overallLevel: string;
  overallScore: number;
  summary: string;
}

// ══════════════════════════════════════════════
// 内部辅助：七政四余格局采集
// ══════════════════════════════════════════════

const GUOLAO_LEVEL_MAP: Record<string, PatternLevel> = {
  "贵格": "上格",
  "富格": "上格",
  "寿格": "中格",
  "贱格": "下格",
  "凶格": "下格",
};

function collectGuolaoPatterns(
  patterns: DetectedGuolaoPattern[] | undefined
): { active: ActivePatternEntry[]; broken: BrokenPatternEntry[] } {
  const active: ActivePatternEntry[] = [];
  const broken: BrokenPatternEntry[] = [];
  if (!patterns) return { active, broken };

  for (const gp of patterns) {
    const level = GUOLAO_LEVEL_MAP[gp.pattern.category] ?? "中格";
    if (gp.matched && gp.confidence > 0.3) {
      active.push({
        system: "七政四余",
        name: gp.pattern.name,
        level,
        conditions_met: gp.matchedConditions,
        description: gp.pattern.description,
        score: Math.round(gp.confidence * 100),
      });
    } else if (!gp.matched && gp.matchedConditions.length > 0) {
      // 部分条件满足但未成格 → 破格候选
      const unmetCount = gp.pattern.conditions.length - gp.matchedConditions.length;
      if (unmetCount <= 2 && unmetCount > 0) {
        broken.push({
          name: gp.pattern.name,
          breakReason: `满足${gp.matchedConditions.length}/${gp.pattern.conditions.length}项条件，尚差${unmetCount}项未达成格`,
        });
      }
    }
  }
  return { active, broken };
}

function collectXmsyPatterns(
  patterns: PatternMatch[] | undefined
): ActivePatternEntry[] {
  const active: ActivePatternEntry[] = [];
  if (!patterns) return active;

  for (const pm of patterns) {
    if (!pm.isPure) continue;
    active.push({
      system: "七政四余",
      name: pm.ruleName,
      level: pm.scoreDelta > 5 ? "上格" : pm.scoreDelta > 0 ? "中格" : "下格",
      conditions_met: [pm.evidence],
      description: pm.matchedExcerpt,
      score: Math.round(pm.confidence * 100),
    });
  }
  return active;
}

// ══════════════════════════════════════════════
// 内部辅助：紫微斗数格局采集
// ══════════════════════════════════════════════

const ZIWEI_LEVEL_MAP: Record<string, PatternLevel> = {
  "superior": "上格",
  "middle": "中格",
  "inferior": "下格",
  "special": "特殊",
};

function collectZiweiPatterns(
  ziweiChart: ZiweiChart | undefined
): { active: ActivePatternEntry[]; broken: BrokenPatternEntry[] } {
  const active: ActivePatternEntry[] = [];
  const broken: BrokenPatternEntry[] = [];
  if (!ziweiChart) return { active, broken };

  let detected: ZiweiDetectedPattern[] = [];
  try {
    detected = detectZiweiPatterns(ziweiChart);
  } catch {
    return { active, broken };
  }

  for (const dp of detected) {
    const level = ZIWEI_LEVEL_MAP[dp.level] ?? "中格";
    if (!dp.broken) {
      active.push({
        system: "紫微斗数",
        name: dp.name,
        level,
        conditions_met: [dp.description],
        description: dp.interpretation,
        score: level === "上格" ? 85 : level === "中格" ? 65 : level === "下格" ? 40 : 70,
      });
    } else {
      broken.push({
        name: dp.name,
        breakReason: dp.breakReason ?? "破格条件触发",
      });
    }
  }
  return { active, broken };
}

// ══════════════════════════════════════════════
// 内部辅助：八字格局采集
// ══════════════════════════════════════════════

function collectBaziPatterns(
  baziChart: BaziChart | undefined,
  baziScoring: BaziScoring | undefined
): { active: ActivePatternEntry[]; broken: BrokenPatternEntry[] } {
  const active: ActivePatternEntry[] = [];
  const broken: BrokenPatternEntry[] = [];
  if (!baziChart) return { active, broken };

  // 从 baziScoring 获取格局名称
  if (baziScoring && baziScoring.geJuName) {
    active.push({
      system: "八字",
      name: baziScoring.geJuName,
      level: baziScoring.geJuScore >= 70 ? "上格" : baziScoring.geJuScore >= 45 ? "中格" : "下格",
      conditions_met: [`格局评分：${baziScoring.geJuScore}分`, `旺衰：${baziScoring.wangshuaiLevel}`],
      description: `八字格局为「${baziScoring.geJuName}」，旺衰等级${baziScoring.wangshuaiLevel}`,
      score: Math.round(baziScoring.geJuScore),
    });
  }

  // 从 detectBaziPatterns 获取特殊格局
  let detected: DetectedBaziPattern[] = [];
  try {
    detected = detectBaziPatterns(baziChart, baziScoring!);
  } catch {
    return { active, broken };
  }

  for (const dp of detected) {
    if (dp.matched && dp.confidence > 0.4) {
      // 避免重复（格局名相同则跳过）
      if (active.some((a) => a.name === dp.patternName && a.system === "八字")) continue;
      const level: PatternLevel =
        dp.category === "special" ? "特殊" :
        dp.category === "congge" ? "中格" :
        dp.category === "huage" ? "上格" : "中格";
      active.push({
        system: "八字",
        name: dp.patternName,
        level,
        conditions_met: [dp.details],
        description: dp.implications,
        score: Math.round(dp.confidence * 100),
      });
    } else if (!dp.matched && dp.confidence > 0.2) {
      broken.push({
        name: dp.patternName,
        breakReason: `置信度${(dp.confidence * 100).toFixed(0)}%未达阈值，格局未纯粹成立`,
      });
    }
  }
  return { active, broken };
}

// ══════════════════════════════════════════════
// 互格分析：跨系统格局互动
// ══════════════════════════════════════════════

// 互格规则表：定义不同系统格局之间的互动关系
const CROSS_INTERACTION_RULES: {
  pattern1Keyword: string;
  pattern2Keyword: string;
  interaction: CrossInteraction;
  analysis: string;
}[] = [
  {
    pattern1Keyword: "命度主得地",
    pattern2Keyword: "紫府同宫",
    interaction: "增强",
    analysis: "七政命度主得地与紫微紫府同宫互相印证，命格根基深厚，贵气加倍。",
  },
  {
    pattern1Keyword: "恩星守命",
    pattern2Keyword: "三奇嘉会",
    interaction: "增强",
    analysis: "七政恩星守命与紫微三奇嘉会相辅，贵人运与禄权科三吉化叠加，一生助力无穷。",
  },
  {
    pattern1Keyword: "四余不侵",
    pattern2Keyword: "日月并明",
    interaction: "增强",
    analysis: "七政四余不侵与紫微日月并明互映，命盘清纯粹正，名利双收之兆。",
  },
  {
    pattern1Keyword: "五星朝元",
    pattern2Keyword: "科权禄拱",
    interaction: "增强",
    analysis: "七政五星朝元与紫微科权禄拱，两大系统同时显示尊贵格局，极为罕见的大贵之命。",
  },
  {
    pattern1Keyword: "正官格",
    pattern2Keyword: "官禄主入命",
    interaction: "增强",
    analysis: "八字正官格与七政官禄主入命相呼应，官运亨通，仕途平顺无疑。",
  },
  {
    pattern1Keyword: "正财格",
    pattern2Keyword: "财星入庙",
    interaction: "增强",
    analysis: "八字正财格与七政财星入庙双验，一生财运丰厚，正当经营大利。",
  },
  {
    pattern1Keyword: "七杀格",
    pattern2Keyword: "禄马交驰",
    interaction: "增强",
    analysis: "八字七杀格的开创力与紫微禄马交驰的动中得利相辅，主在外创业大成。",
  },
  {
    pattern1Keyword: "凶格",
    pattern2Keyword: "inferior",
    interaction: "削弱",
    analysis: "七政凶格与紫微下格同时出现，双重不利信号叠加，须格外谨慎应对人生挑战。",
  },
  {
    pattern1Keyword: "从财格",
    pattern2Keyword: "财星入庙",
    interaction: "增强",
    analysis: "八字从财格与七政财星入庙互为佐证，经商致富格局双重确认。",
  },
  {
    pattern1Keyword: "日月夹命",
    pattern2Keyword: "日月夹命",
    interaction: "增强",
    analysis: "七政与紫微同时呈现日月夹命格局，跨系统一致性极高，声名显赫无疑。",
  },
];

function detectCrossPatterns(
  allActive: ActivePatternEntry[]
): CrossPatternEntry[] {
  const results: CrossPatternEntry[] = [];
  const systems = ["七政四余", "紫微斗数", "八字"] as const;

  // 收集各系统格局名
  const bySystem: Record<string, string[]> = {};
  for (const s of systems) {
    bySystem[s] = allActive.filter((p) => p.system === s).map((p) => p.name);
  }

  // 遍历互格规则
  for (const rule of CROSS_INTERACTION_RULES) {
    let found1 = false;
    let found2 = false;
    let name1 = "";
    let name2 = "";

    for (const s of systems) {
      for (const pName of bySystem[s]) {
        if (pName.includes(rule.pattern1Keyword) || rule.pattern1Keyword.includes(pName)) {
          found1 = true;
          name1 = name1 || `${s}·${pName}`;
        }
        if (pName.includes(rule.pattern2Keyword) || rule.pattern2Keyword.includes(pName)) {
          found2 = true;
          name2 = name2 || `${s}·${pName}`;
        }
      }
    }

    if (found1 && found2 && name1 !== name2) {
      // 避免重复添加
      if (!results.some((r) => r.pattern1 === name1 && r.pattern2 === name2)) {
        results.push({
          pattern1: name1,
          pattern2: name2,
          interaction: rule.interaction,
          analysis: rule.analysis,
        });
      }
    }
  }

  // 通用互格检测：同名格局在不同系统中出现
  for (const p1 of allActive) {
    for (const p2 of allActive) {
      if (p1.system >= p2.system) continue;
      if (p1.name === p2.name || p1.name.includes(p2.name) || p2.name.includes(p1.name)) {
        const key = `${p1.system}·${p1.name}`;
        const key2 = `${p2.system}·${p2.name}`;
        if (!results.some((r) => r.pattern1 === key && r.pattern2 === key2)) {
          results.push({
            pattern1: key,
            pattern2: key2,
            interaction: "增强",
            analysis: `${p1.system}与${p2.system}同时呈现「${p1.name}/${p2.name}」格局，跨系统印证一致，格局力量倍增。`,
          });
        }
      }
    }
  }

  return results;
}

// ══════════════════════════════════════════════
// 综合评级计算
// ══════════════════════════════════════════════

function computeOverallLevel(
  activePatterns: ActivePatternEntry[],
  brokenPatterns: BrokenPatternEntry[],
  crossPatterns: CrossPatternEntry[]
): { level: string; score: number; summary: string } {
  if (activePatterns.length === 0) {
    return {
      level: "无特殊格局",
      score: 50,
      summary: "三个系统均未检测到显著格局，命盘以普通格局论。宜脚踏实地，稳步前行。",
    };
  }

  /**
   * 加权评分
   *
   * B4489 —— **先做单位归一**：七政四余的格局分是两位小数定点（`8500` = 85.00、`7485` = 74.85），
   * 与其它体系的 0–100 混在一起平均会被放大两个数量级，最后 `min(98, …)` 把所有盘压成同一个 98 分
   * ⇒ "综合格局"零信息量（实测 6/6 恒 98 / 上等命格，含"下格 28 / 上格 14 / 破格 7"的盘）。
   * 归一规则见 `pattern_score_normalize.ts`（>100 且 ≤10000 ⇒ /100；仍越界 ⇒ 夹到 [0,100]）。
   */
  const normalized = normalizePatternScores(activePatterns);
  let totalScore = 0;
  let totalWeight = 0;

  for (let i = 0; i < activePatterns.length; i++) {
    const p = activePatterns[i];
    const weight = p.system === "七政四余" ? 0.35 : p.system === "紫微斗数" ? 0.35 : 0.30;
    totalScore += normalized.scores[i] * weight;
    totalWeight += weight;
  }

  let baseScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 50;

  // 互格修正
  for (const cp of crossPatterns) {
    if (cp.interaction === "增强") baseScore += 3;
    else if (cp.interaction === "削弱") baseScore -= 5;
  }

  // 破格修正
  baseScore -= brokenPatterns.length * 2;

  // 上格数量加分
  const upperCount = activePatterns.filter((p) => p.level === "上格").length;
  if (upperCount >= 3) baseScore += 5;
  else if (upperCount >= 2) baseScore += 3;

  // 下格减分
  const lowerCount = activePatterns.filter((p) => p.level === "下格").length;
  if (lowerCount >= 2) baseScore -= 5;

  baseScore = Math.max(10, Math.min(98, baseScore));

  let level: string;
  if (baseScore >= 80) level = "上等命格";
  else if (baseScore >= 65) level = "中上命格";
  else if (baseScore >= 50) level = "中等命格";
  else if (baseScore >= 35) level = "中下命格";
  else level = "下等命格";

  // 生成综合摘要
  const shangGe = activePatterns.filter((p) => p.level === "上格");
  const zhongGe = activePatterns.filter((p) => p.level === "中格");
  const xiaGe = activePatterns.filter((p) => p.level === "下格");
  const teShu = activePatterns.filter((p) => p.level === "特殊");

  const summaryParts: string[] = [];
  summaryParts.push(`综合三大命理系统（七政四余、紫微斗数、八字），共检测到${activePatterns.length}个成格格局。`);
  if (shangGe.length > 0) {
    summaryParts.push(`其中上格${shangGe.length}个（${shangGe.map((p) => p.name).join("、")}），`);
  }
  if (zhongGe.length > 0) {
    summaryParts.push(`中格${zhongGe.length}个，`);
  }
  if (xiaGe.length > 0) {
    summaryParts.push(`下格${xiaGe.length}个，`);
  }
  if (teShu.length > 0) {
    summaryParts.push(`特殊格局${teShu.length}个（${teShu.map((p) => p.name).join("、")}），`);
  }
  if (brokenPatterns.length > 0) {
    summaryParts.push(`另有${brokenPatterns.length}个破格候选（${brokenPatterns.map((b) => b.name).join("、")}）。`);
  }
  if (crossPatterns.length > 0) {
    const enhanced = crossPatterns.filter((c) => c.interaction === "增强").length;
    const weakened = crossPatterns.filter((c) => c.interaction === "削弱").length;
    summaryParts.push(`跨系统互格${crossPatterns.length}对（${enhanced}增强/${weakened}削弱）。`);
  }
  summaryParts.push(`综合评级为「${level}」，格局评分${baseScore}分。`);

  return {
    level,
    score: baseScore,
    summary: summaryParts.join(""),
  };
}

// ══════════════════════════════════════════════
// 主函数
// ══════════════════════════════════════════════

/**
 * 生成星盘格局综合报告
 * 整合果老格局 + 紫微格局 + 八字格局 + 七政规则格局
 */
export function generatePatternReport(report: Partial<FullXMSYReport>): PatternReport {
  const chart: AstroChart = report.astrometricData!;

  // 1. 采集七政四余格局
  const guolaoResult = collectGuolaoPatterns(report.guolaoPatterns ?? chart.guolaoPatterns);
  const xmsyActive = collectXmsyPatterns(report.activePatterns);

  // 2. 采集紫微格局
  const ziweiResult = collectZiweiPatterns(report.ziweiChart);

  // 3. 采集八字格局
  const baziResult = collectBaziPatterns(chart.bazi, report.baziScoring);

  // 4. 合并所有格局
  const allActive: ActivePatternEntry[] = [
    ...guolaoResult.active,
    ...xmsyActive,
    ...ziweiResult.active,
    ...baziResult.active,
  ];

  const allBroken: BrokenPatternEntry[] = [
    ...guolaoResult.broken,
    ...ziweiResult.broken,
    ...baziResult.broken,
  ];

  // 5. 互格检测
  const crossPatterns = detectCrossPatterns(allActive);

  // 6. 综合评级
  const overall = computeOverallLevel(allActive, allBroken, crossPatterns);

  return {
    activePatterns: allActive,
    brokenPatterns: allBroken,
    crossPatterns,
    overallLevel: overall.level,
    overallScore: overall.score,
    summary: overall.summary,
  };
}
