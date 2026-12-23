import { SCORABLE_VERIFICATIONS } from "./types.ts";

export interface ReportGates {
  canShowHistoricalFit: boolean;
  canShowMajorLimit: boolean;
  canShowAnnualEvents: boolean;
  canShowMonthlyPeak: boolean;
  canShowDetailedReading: boolean;
  canShowStrictXmsyJudgement: boolean;
  canShowAuxiliaryReading: boolean;
  /** 实验性阶段参考显示闸门：大限仍是实验模型时，允许显示辅助探索层，但必须标注"实验推演" */
  canShowExperimentalPeriodReading: boolean;

  reasonCodes: string[];
  userMessage: string;
}

/** Structural type for the subset of FullXMSYReport used by deriveReportGates */
interface ReportGatesInput {
  diagnosis?: { status?: string };
  auditTrace?: { sourceVerification?: string; ruleId: string }[];
  timeline?: { timelineType?: string; usableForHighConfidencePrediction?: boolean }[];
  backtest?: { overallExplanationAccuracy?: number | null };
  astrometricData?: object;
  annualEvidence?: { confidence: number }[];
}

export function deriveReportGates(report: ReportGatesInput): ReportGates {
  const ruleCoverageLow =
    report.diagnosis?.status === "RULE_COVERAGE_LOW" || 
    report.diagnosis?.status === "EVIDENCE_ACTIVATION_LOW";

  // 检查是否含有 verified_original 且 canScore 的规则触发
  const noVerifiedRules =
    !report.auditTrace ||
    report.auditTrace.filter((n) =>
      n.sourceVerification && SCORABLE_VERIFICATIONS.has(n.sourceVerification) || 
      n.ruleId.startsWith("XMSY_VER_")
    ).length === 0;

  // 检查是否是大限模拟（只要有任一期限标注为实验性或不可用于高置信预测，即视为整体模拟）
  const simulatedTimeline =
    !report.timeline ||
    report.timeline.length === 0 ||
    report.timeline.some((t) =>
      t.timelineType === "SIMULATED_PLACEHOLDER" ||
      t.timelineType === "XMSY_LIMIT_V1_EXPERIMENTAL" ||
      t.usableForHighConfidencePrediction === false
    );

  // 检查是否没有回测（null 和 undefined 均为无回测）
  const noBacktest =
    !report.backtest ||
    report.backtest.overallExplanationAccuracy === null ||
    report.backtest.overallExplanationAccuracy === undefined;

  // 检查星历是否是降级平太阳时
  const astroData = report.astrometricData as { ephemeris?: { fallbackUsed?: boolean; precisionGrade?: string } } | undefined;
  const ephemerisWeak =
    astroData?.ephemeris?.fallbackUsed === true ||
    astroData?.ephemeris?.precisionGrade === "fallback";

  // NOTE: 流年证据链是否有足够高置信度项（conf >= 0.55）
  const hasHighConfidenceAnnualEvidence =
    Array.isArray(report.annualEvidence) &&
    report.annualEvidence.some((e) => e.confidence >= 0.55);

  // 本命结构展示阈值（最宽松，只要排盘有效即可）
  const canShowNatalStructure =
    !ruleCoverageLow &&
    !ephemerisWeak;

  // P0-2 修正：大限正式显示需排除实验模型 + 要求回测精度达标
  // NOTE: 真正可断的大限必须是 usableForHighConfidencePrediction === true 的全部期限
  // 大限与流年分析在排盘有效时始终可见
  const canShowMajorLimit = canShowNatalStructure;
  const canShowAnnualEvents = canShowNatalStructure;

  // P0-2 修正：流月应期依赖流年 + 需要高置信流年证据节点
  const canShowMonthlyPeak =
    canShowAnnualEvents &&
    hasHighConfidenceAnnualEvidence;

  // 严格流年断事闸门（只有当一切完备时，才生成严格的高置信古籍断语）
  const canShowStrict =
    canShowNatalStructure &&
    !simulatedTimeline &&
    !noBacktest &&
    (report.backtest?.overallExplanationAccuracy ?? 0) >= 0.55;

  // 实验性阶段参考闸门：即使大限是实验模型，也允许显示带"实验参考"标签的辅助层
  const canShowExperimentalPeriodReading =
    canShowNatalStructure && simulatedTimeline;

  return {
    canShowHistoricalFit: canShowNatalStructure && !noBacktest,
    canShowMajorLimit,
    canShowAnnualEvents,
    canShowMonthlyPeak,
    canShowStrictXmsyJudgement: canShowStrict,
    canShowAuxiliaryReading: true,
    canShowDetailedReading: canShowNatalStructure,
    canShowExperimentalPeriodReading,

    reasonCodes: [
      ruleCoverageLow ? (report.diagnosis?.status || "RULE_COVERAGE_LOW") : "",
      noVerifiedRules ? "NO_VERIFIED_RULES" : "",
      simulatedTimeline ? "SIMULATED_TIMELINE" : "",
      noBacktest ? "NO_BACKTEST" : "",
      ephemerisWeak ? "EPHEMERIS_WEAK" : "",
    ].filter(Boolean),

    userMessage: canShowStrict
      ? "当前证据足以输出《星命易学》严格层判断。"
      : simulatedTimeline
        ? "大限系统仍为实验模型，当前仅输出阶段参考与辅助探索，不能输出高置信流年断事。"
        : "当前严格证据不足，只能输出排盘状态、辅助分析和修复建议，不能输出高置信流年断事。"
  };
}
