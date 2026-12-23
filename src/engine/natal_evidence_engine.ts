import { AstroChart, EvidenceNode, RuleDefinition, SCORABLE_VERIFICATIONS } from "./types.ts";
import { executeRule } from "./rule_executor.ts";

export function buildNatalEvidence(chart: AstroChart, verifiedRules: RuleDefinition[]): EvidenceNode[] {
  const evidence: EvidenceNode[] = [];

  for (const rule of verifiedRules) {
    // 强制仅基于可评分标签且参与评分的本命规则
    if (SCORABLE_VERIFICATIONS.has(rule.sourceVerification) && rule.canScore && (typeof rule.conditionSchema !== "string" && rule.conditionSchema?.type !== "annual_trigger") && (typeof rule.conditionSchema !== "string" && rule.conditionSchema?.type !== "monthly_trigger")) {
      const node = executeRule(rule, { chart, layer: "natal" });
      if (node) {
        evidence.push(node);
      }
    }
  }
  return evidence;
}
