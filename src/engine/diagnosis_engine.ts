import { FullXMSYReport, MismatchDiagnosis, DiagnosticStatus, RuleDefinition, DiagnosticScores, EvidenceNode, AuditTraceNode, TimingPeriod, AnnualEvidence, SCORABLE_VERIFICATIONS } from "./types.ts";

function isGeneratedPseudoRule(rule: RuleDefinition): boolean {
  return !!(
    /论星命精要第\d+法/.test(rule.originalText || "") ||
    /行限遇之，吉凶互见/.test(rule.originalText || "") ||
    rule.conditionSchema === "true" ||
    (rule.sourceUrl?.includes("ctext.org/library.pl?if=en&file=93333") && !rule.sourceLine?.includes("真实页码"))
  );
}

import { RuleCoverageByDomain } from "./types.ts";

function getRuleDomains(rule: RuleDefinition): string[] {
  const domains = new Set<string>();
  if (rule.domain && Array.isArray(rule.domain)) {
    rule.domain.forEach(d => domains.add(d));
  }
  if (rule.effectSchema?.aspect) {
    domains.add(rule.effectSchema.aspect);
  }
  
  // 规范化领域名称到界面统一的 12 大项
  const normalized = Array.from(domains).map(d => {
    if (d === "财富" || d === "财帛") return "财运";
    if (d === "婚姻" || d === "爱情") return "夫妻";
    if (d === "子息") return "子女";
    if (d === "官运") return "官禄";
    return d;
  });
  return Array.from(new Set(normalized));
}

function makeDiagnosis(
  status: DiagnosticStatus,
  mainReason: string,
  recommendedAction: string[],
  scores: DiagnosticScores,
  domainCoverage?: Record<string, RuleCoverageByDomain>
): MismatchDiagnosis {
  return {
    status,
    mainReason,
    secondaryReasons: [],
    recommendedAction,
    allowedOutput: ["本命证据分析", "流年证据链说明"],
    forbiddenOutput: ["未经回测的高置信断事"],
    scores,
    domainCoverage
  };
}

export function diagnoseMismatch(report: FullXMSYReport, ruleBase: RuleDefinition[]): MismatchDiagnosis {
  const verifiedRules = ruleBase.filter(r =>
    SCORABLE_VERIFICATIONS.has(r.sourceVerification) &&
    r.canScore === true &&
    !isGeneratedPseudoRule(r)
  );

  const appliedVerifiedEvidence = [
    ...(report.auditTrace || []),
    ...(report.natalEvidence || []),
    ...(report.annualEvidence || []).flatMap((e: AnnualEvidence) => [
      ...(e.natalEvidence || []),
      ...(e.limitEvidence || []),
      ...(e.annualEvidence || []),
      ...(e.monthlyEvidence || [])
    ])
  ].filter((e: EvidenceNode | AuditTraceNode): e is EvidenceNode => {
    if (!('layer' in e) || !('usable' in e)) return false;
    const ev = e as EvidenceNode;
    const r = ruleBase.find(rule => rule.ruleId === ev.ruleId);
    return !!r && SCORABLE_VERIFICATIONS.has(r.sourceVerification) && r.canScore === true && ev.usable !== false;
  });

  const ruleCatalogCoverage = Math.min(1.0, verifiedRules.length / 30);
  const chartEvidenceCoverage = Math.min(1.0, appliedVerifiedEvidence.length / 3);
  const ruleCoverage = ruleCatalogCoverage >= 1.0 ? chartEvidenceCoverage : 0;

  const simulatedTimeline = report.timeline?.some((t: TimingPeriod) =>
    t.timelineType === "SIMULATED_PLACEHOLDER" ||
    t.usableForHighConfidencePrediction === false
  );

  const historicalFit =
    typeof report.backtest?.overallExplanationAccuracy === "number"
      ? report.backtest.overallExplanationAccuracy
      : null;

  // 12 个核心领域
  const DOMAINS_TO_TRACK = ["事业", "财运", "学业", "健康", "夫妻", "福德", "父母", "子女", "兄弟", "田宅", "迁移", "综合"];
  const domainCoverage: Record<string, RuleCoverageByDomain> = {};

  for (const domain of DOMAINS_TO_TRACK) {
    const rulesForDomain = verifiedRules.filter(r => getRuleDomains(r).includes(domain));
    const activatedForDomain = appliedVerifiedEvidence.filter(e => {
      const r = ruleBase.find(rule => rule.ruleId === e.ruleId);
      return r && getRuleDomains(r).includes(domain);
    });

    const verifiedRuleCount = rulesForDomain.length;
    const activatedEvidenceCount = activatedForDomain.length;

    let canJudge: "可断" | "弱断" | "不可断" = "不可断";
    if (verifiedRuleCount >= 2 && activatedEvidenceCount >= 1) {
      canJudge = "可断";
    } else if (verifiedRuleCount >= 1) {
      canJudge = "弱断";
    }

    const missingIds = rulesForDomain
      .filter(r => !appliedVerifiedEvidence.some(e => e.ruleId === r.ruleId))
      .map(r => r.ruleId);

    domainCoverage[domain] = {
      domain,
      verifiedRuleCount,
      activatedEvidenceCount,
      canJudge,
      missing: missingIds
    };
  }

  // B4495：**单位统一到 0–100**（此前 rule_* 是 0–1、algorithm 90、event_mapping 0–100 混用，
  // 面板按 0–1 渲染 ⇒ 显示 9000%；同时去掉三个"假指标"：`?? 80`、硬编码 90、占位 50）。
  const stabilityPct = typeof report.stability?.stabilityScore === 'number' ? report.stability.stabilityScore : null;
  const scores = {
    birth_time_confidence: stabilityPct,
    chart_stability: stabilityPct,
    algorithm_confidence: null as number | null,
    event_mapping_quality: historicalFit !== null ? Math.round(historicalFit * 100) : null,
    rule_coverage: Math.round(ruleCoverage * 100),
    ruleCatalogCoverage: Math.round(ruleCatalogCoverage * 100),
    chartEvidenceCoverage: Math.round(chartEvidenceCoverage * 100),
    historical_fit_score: historicalFit
  };

  if (ruleCatalogCoverage < 1.0) {
    return makeDiagnosis(
      "RULE_CATALOG_LOW",
      `已核验《星命易学》规则库数量不足（当前共 ${verifiedRules.length} 条，要求至少 30 条），不能评估历史吻合率。`,
      [
        "补充 verified_original 真实古籍原文规则",
        "禁止输出 HIGH_MATCH",
        "禁止输出高置信流年与流月高峰"
      ],
      scores,
      domainCoverage
    );
  }

  if (chartEvidenceCoverage < 1.0) {
    return makeDiagnosis(
      "EVIDENCE_ACTIVATION_LOW",
      `已核验规则库数量充足（共 ${verifiedRules.length} 条），但当前命盘实际触发可用证据仅 ${appliedVerifiedEvidence.length} 条，可用证据不足以保证批断置信度。`,
      [
        "补充可能丢失的古籍原文触发条件",
        "不判定规则库为空，仅判定当前命盘可用证据不足"
      ],
      scores,
      domainCoverage
    );
  }

  if (simulatedTimeline) {
    return makeDiagnosis("TIMING_ENGINE_WEAK", "限年系统仍为模拟阶段，不能参与断事。", [
      "实现真实限年/行限系统",
      "模拟 timeline 不得进入事件证据链"
    ], scores, domainCoverage);
  }

  if (historicalFit === null) {
    return makeDiagnosis("NOT_EVALUABLE", "未形成有效历史回测，不能判断生辰或批算是否准确。", [
      "补充至少 5 个历史事件",
      "按领域、应期、方向三层回测"
    ], scores, domainCoverage);
  }

  if (historicalFit >= 0.75) {
    return makeDiagnosis("HIGH_MATCH", "历史事件回测较吻合，可作为低到中等置信度流年参考。", [], scores, domainCoverage);
  }

  return makeDiagnosis("PARTIAL_MATCH", "历史事件仅部分吻合，需要区分生辰问题、应期问题或规则问题。", [
    "进入反推诊断",
    "拆分领域匹配、应期匹配、方向匹配"
  ], scores, domainCoverage);
}
