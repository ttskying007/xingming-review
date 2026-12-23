/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Conflict Resolution Engine (格局互助、对冲与制化冲突消解引擎)
 * Implements sophisticated checks on active patterns to adjust score deltas,
 * confidence levels, and annotate pattern status based on planetary mitigators.
 */

import { PatternMatch, AstroChart, RuleDefinition } from "./types.ts";
import { RULE_BASE } from "./rule_base.ts";
import { BRANCHES } from "./constants.ts";

export interface ConflictAuditLog {
  patternId: string;
  originalScore: number;
  newScore: number;
  originalConfidence: number;
  newConfidence: number;
  resolutionType: "SUPPORT" | "OPPOSE" | "MITIGATE" | "PURE";
  resolutionMessage: string;
  /** 第一个冲突系统名称 */
  systemA?: string;
  /** 第二个冲突系统名称 */
  systemB?: string;
  /** 冲突维度 */
  aspect?: string;
  /** 系统A的具体结论证据 */
  evidenceA?: string;
  /** 系统B的具体结论证据 */
  evidenceB?: string;
  /** 矛盾原因分析 */
  reasoning?: string;
}

export class ConflictResolutionEngine {
  /**
   * Evaluates the interactions of matched patterns and planetary mitigators in the birth chart
   * to dynamically refine scores and confidence, ensuring ancient complex structures are properly read.
   */
  public static resolve(
    rawMatches: PatternMatch[],
    chart: AstroChart
  ): {
    purifiedPatterns: PatternMatch[];
    auditLogs: ConflictAuditLog[];
  } {
    const activeIds = rawMatches.map(p => p.ruleId);
    const purifiedPatterns: PatternMatch[] = [];
    const auditLogs: ConflictAuditLog[] = [];

    // Helper to find mitigating stars
    const ziqiPos = chart.stars["紫气"];
    const yueboPos = chart.stars["月孛"];
    const rahuPos = chart.stars["罗睺"];
    const ketuPos = chart.stars["计都"];
    const jupiterPos = chart.stars["木星"];
    const sunPos = chart.stars["太阳"];

    for (const p of rawMatches) {
      let scoreDelta = p.scoreDelta;
      let confidence = p.confidence;
      let resolutionType: "SUPPORT" | "OPPOSE" | "MITIGATE" | "PURE" = "PURE";
      let resolutionMessage = "格局完好，无特殊生克冲克干扰。";
      let disqualifiedBy = p.disqualifiedBy;

      const rawDef = RULE_BASE.find(r => r.ruleId === p.ruleId);
      
      if (!rawDef) {
        purifiedPatterns.push(p);
        continue;
      }

      const isPositive = (rawDef.effectSchema.scoreDelta ?? 0) >= 0;

      // 1. Check for OVERRIDE (High-tier rule eats/eclipses low-tier rule)
      const isOverridden = RULE_BASE.some(r => r.overrideRules?.includes(p.ruleId) && activeIds.includes(r.ruleId));
      if (isOverridden) {
        scoreDelta = Math.round(scoreDelta * 0.15);
        confidence = Math.max(0.1, confidence - 0.5);
        p.isPure = false;
        disqualifiedBy = "高级吉格/凶格强行吞并或破局 (Override)";
        resolutionType = "OPPOSE";
        resolutionMessage = "【高阶冲并】被本命盘中更高优先级的星系格局合并与降权。";
      }

      // 2. Check for "逢冲即破" (吉格逢冲降为伪格/破格)
      let isBrokenByClash = false;
      if (isPositive && !isOverridden) {
        const matchedKeywords = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
        const maleficStars = ["火星", "土星", "罗睺", "计都", "月孛"];

        for (const starName of matchedKeywords) {
          const starObj = chart.stars[starName];
          if (!starObj) continue;

          // 检查该吉曜是否是本规则的主角
          if (rawDef.originalText.includes(starName)) {
            const starBranch = starObj.branchPalace || starObj.palaceName;
            const starBranchIdx = BRANCHES.indexOf(starBranch);
            if (starBranchIdx !== -1) {
              const clashBranch = BRANCHES[(starBranchIdx + 6) % 12];
              
              // 检查对宫是否有恶星冲照
              for (const malStar of maleficStars) {
                const malObj = chart.stars[malStar];
                if (malObj && (malObj.branchPalace || malObj.palaceName) === clashBranch) {
                  isBrokenByClash = true;
                  scoreDelta = Math.round(scoreDelta * 0.25); // 扣减75%
                  confidence = Math.max(0.1, confidence - 0.4);
                  disqualifiedBy = `对宫 ${malStar} 冲破吉格`;
                  resolutionType = "OPPOSE";
                  resolutionMessage = `【逢冲即破】《果老星宗·十一曜定格歌》：“最怕对宫冲照，若逢冲破，则吉格不吉。”吉曜[${starName}]遭遇对宫[${malStar}]凶曜直冲，名利虚花，吉格破损。`;
                  break;
                }
              }
            }
          }
          if (isBrokenByClash) break;
        }
      }

      // 3. Check for "有制则吉" (凶格制化解厄)
      let isMitigated = false;
      if (!isPositive && !isOverridden && !isBrokenByClash) {
        // A. 【紫气制月孛】
        if (rawDef.originalText.includes("月孛") || rawDef.originalText.includes("孛")) {
          const ziqiObj = chart.stars["紫气"];
          if (ziqiObj && (ziqiObj.brightness === "明" || ziqiObj.palaceName === "命宫")) {
            scoreDelta = Math.round(scoreDelta * 0.4); // 降低60%凶性
            confidence = Math.max(0.3, confidence - 0.2);
            isMitigated = true;
            resolutionType = "MITIGATE";
            disqualifiedBy = "五星化解生克（紫气制孛）";
            resolutionMessage = "【有制则吉】《星命易学》：“月孛之恶，见紫气则能伏。”本命紫气高照，克制月孛之邪，化凶为吉。";
          }
        }

        // B. 【太阳化罗计】
        if (!isMitigated && (rawDef.originalText.includes("罗睺") || rawDef.originalText.includes("计都") || rawDef.originalText.includes("罗") || rawDef.originalText.includes("计"))) {
          const sunObj = chart.stars["太阳"];
          if (sunObj && (sunObj.brightness === "明" || sunObj.palaceName === "命宫" || sunObj.palaceName === "官禄")) {
            scoreDelta = Math.round(scoreDelta * 0.4); // 降低60%凶性
            confidence = Math.max(0.3, confidence - 0.2);
            isMitigated = true;
            resolutionType = "MITIGATE";
            disqualifiedBy = "五星化解生克（太阳化罗计）";
            resolutionMessage = "【有制则吉】《星命易学》：“罗计之横，见太阳则能化。”庙旺太阳星君普照，消融罗计之暗。";
          }
        }

        // C. 【太阴/水星降火星】
        if (!isMitigated && (rawDef.originalText.includes("火星") || rawDef.originalText.includes("火"))) {
          const moonObj = chart.stars["太阴"];
          const waterObj = chart.stars["水星"];
          const hasMoonMitigate = moonObj && (moonObj.brightness === "明" || moonObj.palaceName === "命宫");
          const hasWaterMitigate = waterObj && (waterObj.brightness === "明" || waterObj.palaceName === "命宫");

          if (hasMoonMitigate || hasWaterMitigate) {
            scoreDelta = Math.round(scoreDelta * 0.5); // 降低50%凶性
            confidence = Math.max(0.3, confidence - 0.15);
            isMitigated = true;
            resolutionType = "MITIGATE";
            disqualifiedBy = "五星化解生克（水月降火）";
            resolutionMessage = `【有制则吉】《星命易学》：“火星虽烈，见太阴则能降，见水星则能克。”本命盘见[${hasMoonMitigate ? '太阴' : '水星'}]调和，火厄伏降。`;
          }
        }

        // D. 【木星/太阳辟土星】
        if (!isMitigated && (rawDef.originalText.includes("土星") || rawDef.originalText.includes("土") || rawDef.originalText.includes("刑"))) {
          const jupiterObj = chart.stars["木星"];
          const sunObj = chart.stars["太阳"];
          const hasJupMitigate = jupiterObj && (jupiterObj.brightness === "明" || jupiterObj.palaceName === "命宫");
          const hasSunMitigate = sunObj && (sunObj.brightness === "明" || sunObj.palaceName === "命宫");

          if (hasJupMitigate || hasSunMitigate) {
            scoreDelta = Math.round(scoreDelta * 0.5); // 降低50%
            confidence = Math.max(0.4, confidence - 0.1);
            isMitigated = true;
            resolutionType = "MITIGATE";
            disqualifiedBy = "五星化解生克（木阳辟土）";
            resolutionMessage = `【有制则吉】《星命易学》：“土星虽枯，见木曜则能辟。”本命见[${hasJupMitigate ? '木星' : '太阳'}]照拱，枯燥之土化为有用。`;
          }
        }
      }

      // 4. Check for SUPPORTING synergies (群曜联珠)
      if (isPositive && !isOverridden && !isBrokenByClash) {
        const similarAuspiciousCount = rawMatches.filter(other => {
          if (other.ruleId === p.ruleId) return false;
          const otherDef = RULE_BASE.find(r => r.ruleId === other.ruleId);
          return otherDef && otherDef.effectSchema.aspect === rawDef.effectSchema.aspect && (otherDef.effectSchema.scoreDelta ?? 0) >= 0;
        }).length;

        if (similarAuspiciousCount >= 2) {
          scoreDelta = Math.min(45, Math.round(scoreDelta * 1.25));
          confidence = Math.min(1.0, confidence + 0.1);
          resolutionType = "SUPPORT";
          resolutionMessage = "【群曜联珠】《果老星宗》：“群曜扶合，锦上添花。”同类吉曜交织呼应，吉能倍增。";
        }
      }

      const updatedPattern: PatternMatch = {
        ...p,
        scoreDelta,
        confidence,
        disqualifiedBy: disqualifiedBy ? disqualifiedBy : (resolutionType === "MITIGATE" ? "五星化解生克（星命制化）" : undefined)
      };

      purifiedPatterns.push(updatedPattern);

      if (scoreDelta !== p.scoreDelta || confidence !== p.confidence || resolutionType !== "PURE") {
        /** B5347：置信度存在 0–1 / 0–100 两种量纲，展示前先归一 */
        const confPct = (c: number) => Math.round((c > 1 ? c : c * 100));
        auditLogs.push({
          patternId: p.ruleId,
          originalScore: p.scoreDelta,
          newScore: scoreDelta,
          originalConfidence: p.confidence,
          newConfidence: confidence,
          resolutionType,
          resolutionMessage,
          systemA: "七政四余",
          systemB: resolutionType === "OPPOSE" ? (disqualifiedBy || "对宫凶曜") : resolutionType === "MITIGATE" ? "制化星曜" : "同类吉曜",
          aspect: rawDef?.effectSchema?.aspect || "格局制化",
          evidenceA: `格局「${rawDef?.name || (rawDef?.normalizedText ? rawDef.normalizedText.slice(0, 18).replace(/[，,。;；\s]+$/, '') : p.ruleId)}」（${p.ruleId}）原始分值${p.scoreDelta}、置信度${confPct(p.confidence)}%`,
          evidenceB: resolutionType === "OPPOSE" ? `冲克降权后分值${scoreDelta}、置信度${confPct(confidence)}%` : resolutionType === "MITIGATE" ? `制化化解后分值${scoreDelta}、置信度${confPct(confidence)}%` : `协同增强后分值${scoreDelta}、置信度${confPct(confidence)}%`,
          reasoning: resolutionMessage,
        });
      }
    }

    return {
      purifiedPatterns,
      auditLogs
    };
  }
}
