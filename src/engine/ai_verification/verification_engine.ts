/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI验证与交叉检查主引擎 (AI Verification & Cross-Check Engine)
 *
 * 职责：
 *   1. 检查各命理系统（八字/紫微/铁板/邵子/皇极）内部是否自洽
 *   2. 调用交叉验证规则进行系统间比对
 *   3. 综合计算总体置信度（0-100）
 *   4. 检测冲突并按严重程度分级
 *   5. 置信度低时生成诊断路径与时辰反推建议
 */

import type { FullXMSYReport } from "../types.ts";
import { CROSS_VALIDATION_RULES } from "./cross_validation.ts";

// ============================================================
// 一、共享接口定义
// ============================================================

/** 已知人生事件 */
export interface LifeEvent {
  year: number;
  age: number;
  type: "marriage" | "childbirth" | "career_change" | "relocation" | "illness" | "promotion" | "loss" | "wealth";
  description: string;
}

/** 已知六亲信息 */
export interface KinshipInfo {
  fatherZodiac?: string;     // 父亲属相
  motherZodiac?: string;     // 母亲属相
  spouseZodiac?: string;     // 配偶属相
  siblingCount?: number;     // 兄弟姐妹数
  childrenCount?: number;    // 子女数
  birthOrder?: number;       // 排行
}

/** 验证请求 */
export interface VerificationRequest {
  localResults: FullXMSYReport;
  birthData: any;
  knownEvents?: LifeEvent[];
  knownKinship?: KinshipInfo;
}

/** 交叉检查单项结果 */
export interface CrossCheckResult {
  systemA: string;
  systemB: string;
  aspect: string;
  consistent: boolean;
  confidence: number;
  detail: string;
  evidenceA?: string;
  evidenceB?: string;
  reasoning?: string;
}

/** 冲突条目 */
export interface ConflictItem {
  systems: string[];
  aspect: string;
  descriptions: string[];
  severity: "high" | "medium" | "low";
  possibleCause: string;
}

/** 时辰反推建议 */
export interface TimeRectificationSuggestion {
  currentHour: number;
  suggestedHour: number;
  confidence: number;
  evidence: string[];
}

/** 诊断步骤 */
export interface DiagnosisStep {
  step: number;
  check: string;
  result: "pass" | "fail" | "warning" | "skip";   // B4495：skip = 未测（无回测样本等），不是"通过"
  detail: string;
  nextAction: string;
}

/** 验证结果 */
export interface VerificationResult {
  overallConfidence: number;
  systemScores: Record<string, number>;
  crossValidation: CrossCheckResult[];
  conflicts: ConflictItem[];
  suggestions: string[];
  timeRectification?: TimeRectificationSuggestion;
  diagnosisPath?: DiagnosisStep[];
}

// ============================================================
// 二、系统内部一致性检查
// ============================================================

interface SystemCheckResult {
  score: number;
  issues: string[];
}

/** 八字系统内部一致性 */
function checkBaziConsistency(report: FullXMSYReport): SystemCheckResult {
  const bazi = report.baziScoring;
  if (!bazi) return { score: 0, issues: ["八字五维评分数据缺失"] };

  const issues: string[] = [];
  let score = 70;

  if (!bazi.wangshuaiLevel) {
    issues.push("旺衰等级未计算");
    score -= 20;
  }
  if (!bazi.geJuName) {
    issues.push("格局名称未判定");
    score -= 15;
  }
  // 非中和局应有喜忌神
  if (bazi.xiElements.length === 0 && bazi.jiElements.length === 0 && bazi.wangshuaiLevel !== "中和") {
    issues.push("喜忌神未划分（非中和局应有喜忌）");
    score -= 15;
  }
  if (!bazi.dayunScores || bazi.dayunScores.length === 0) {
    issues.push("大运流年分值未计算");
    score -= 10;
  }
  if (bazi.wangshuaiScore < 0 || bazi.wangshuaiScore > 100) {
    issues.push("旺衰分超出合理范围[0-100]");
    score -= 10;
  }
  if (bazi.score < 0 || bazi.score > 100) {
    issues.push("八字总评分超出合理范围");
    score -= 10;
  }

  // 正向加分项
  if (bazi.dayunScores && bazi.dayunScores.length >= 8) score += 5; // 大运完整
  if (bazi.xiElements.length > 0 && bazi.jiElements.length > 0) score += 5; // 喜忌完备
  if (bazi.geJuName && bazi.geJuName !== "普通格") score += 3; // 格局判定明确
  // 额外扣分项
  if (!((bazi as any).shiShenDistribution) || Object.keys((bazi as any).shiShenDistribution).length < 5) {
    issues.push("十神分布不完整");
    score -= 8;
  }

  return { score: Math.max(0, score), issues };
}

/** 紫微系统内部一致性 */
function checkZiweiConsistency(report: FullXMSYReport): SystemCheckResult {
  const ziwei = report.ziweiChart;
  if (!ziwei) return { score: 0, issues: ["紫微斗数排盘数据缺失"] };

  const issues: string[] = [];
  let score = 70;

  if (!ziwei.palaces || ziwei.palaces.length !== 12) {
    issues.push(`十二宫数据不完整（期望12宫，实际${ziwei.palaces?.length ?? 0}宫）`);
    score -= 25;
  }
  if (ziwei.mingGong < 0 || ziwei.mingGong > 11) {
    issues.push("命宫索引超出有效范围");
    score -= 20;
  }
  const mingPalace = ziwei.palaces?.[ziwei.mingGong];
  if (!mingPalace || (mingPalace.mainStars.length === 0 && mingPalace.brightness !== "空宫")) {
    issues.push("命宫主星与空宫状态矛盾");
    score -= 10;
  }
  if (!ziwei.sihua || !ziwei.sihua.lu || !ziwei.sihua.ji) {
    issues.push("四化信息不完整");
    score -= 10;
  }
  if (!ziwei.daxian || ziwei.daxian.length === 0) {
    issues.push("大限数据未排定");
    score -= 10;
  }
  if (ziwei.wuxingJu < 2 || ziwei.wuxingJu > 6) {
    issues.push("五行局数值异常");
    score -= 10;
  }

  // 正向加分
  if (ziwei.palaces && ziwei.palaces.filter(p => p.mainStars.length > 0).length >= 10) score += 5;
  if ((ziwei as any).sihuaMap && Object.keys((ziwei as any).sihuaMap).length === 4) score += 5;
  // 额外扣分
  if (!ziwei.palaces || ziwei.palaces.length !== 12) {
    issues.push("宫位数量异常（应为12宫）");
    score -= 15;
  }

  return { score: Math.max(0, score), issues };
}

/** 铁板神数系统内部一致性 */
function checkTiebanConsistency(report: FullXMSYReport): SystemCheckResult {
  const tieban = report.tiebanResult;
  if (!tieban) return { score: 0, issues: ["铁板神数排盘数据缺失"] };

  const issues: string[] = [];
  let score = 70;

  if (tieban.taixuanTotal <= 0) {
    issues.push("太玄总数异常（≤0）");
    score -= 20;
  }
  if (!tieban.xiantianGua || !tieban.houtianGua) {
    issues.push("先天卦/后天卦未推导");
    score -= 15;
  }
  if (!tieban.clauses || tieban.clauses.length === 0) {
    issues.push("未匹配到任何条文");
    score -= 25;
  }
  // 检查六亲条文覆盖
  const domains = new Set(tieban.clauses?.map((c) => c.domain) ?? []);
  const kinshipDomains = ["father", "mother", "spouse", "children", "sibling"];
  const missingKinship = kinshipDomains.filter((d) => !domains.has(d));
  if (missingKinship.length > 2) {
    issues.push(`六亲条文覆盖不足（缺失：${missingKinship.join("、")}）`);
    score -= 10;
  }

  // 正向加分
  if (tieban.taixuanTotal > 0 && tieban.taixuanTotal < 10000) score += 5;
  if (tieban.clauses && tieban.clauses.length >= 5) score += 5;
  // 额外扣分
  if (domains.size < 3) {
    issues.push("条文覆盖领域不足（少于3类）");
    score -= 8;
  }

  return { score: Math.max(0, score), issues };
}

/** 邵子神数系统内部一致性 */
function checkShaoziConsistency(report: FullXMSYReport): SystemCheckResult {
  const shaozi = report.shaoziResult;
  if (!shaozi) return { score: 0, issues: ["邵子神数排盘数据缺失"] };

  const issues: string[] = [];
  let score = 70;

  if (shaozi.factSum <= 0) {
    issues.push("FactSum总数异常（≤0）");
    score -= 20;
  }
  if (!shaozi.clauses || shaozi.clauses.length === 0) {
    issues.push("未匹配到任何条文");
    score -= 25;
  }
  if (!shaozi.yuanHuiYunShi) {
    issues.push("元会运世定位缺失");
    score -= 15;
  }
  if (shaozi.minuteBase < 0) {
    issues.push("刻分基数为负");
    score -= 10;
  }

  // 正向加分
  if (shaozi.factSum > 0 && shaozi.factSum < 10000) score += 5;
  if (shaozi.clauses && shaozi.clauses.length >= 5) score += 5;
  // 额外扣分
  if (!shaozi.clauses || shaozi.clauses.length < 3) {
    issues.push("匹配条文数量过少");
    score -= 10;
  }

  return { score: Math.max(0, score), issues };
}

/** 皇极经世系统内部一致性 */
function checkHuangjiConsistency(report: FullXMSYReport): SystemCheckResult {
  const huangji = report.huangjiResult;
  if (!huangji) return { score: 0, issues: ["皇极经世排盘数据缺失"] };

  const issues: string[] = [];
  let score = 70;

  if (!huangji.natalGua) {
    issues.push("本命卦未推导");
    score -= 20;
  }
  if (!huangji.annualGua) {
    issues.push("值年卦未推导");
    score -= 15;
  }
  if (huangji.finalScore < 0 || huangji.finalScore > 100) {
    issues.push("皇极最终分值超出[0-100]");
    score -= 15;
  }
  if (!huangji.yearlyScores || huangji.yearlyScores.length === 0) {
    issues.push("逐年分值未计算");
    score -= 15;
  }
  if (!huangji.direction) {
    issues.push("方位信息缺失");
    score -= 10;
  }

  // 正向加分
  if (huangji.yearlyScores && huangji.yearlyScores.length >= 10) score += 5;
  if (huangji.direction && huangji.direction.length > 0) score += 5;
  // 额外扣分
  if (!huangji.yearlyScores || huangji.yearlyScores.length < 5) {
    issues.push("逐年分值覆盖不足");
    score -= 8;
  }

  return { score: Math.max(0, score), issues };
}

// ============================================================
// 三、冲突检测
// ============================================================

function detectConflicts(crossResults: CrossCheckResult[]): ConflictItem[] {
  const conflicts: ConflictItem[] = [];

  for (const result of crossResults) {
    if (result.consistent) continue;

    // 根据置信度判断严重程度
    let severity: ConflictItem["severity"];
    if (result.confidence < 0.4) {
      severity = "high";
    } else if (result.confidence < 0.7) {
      severity = "medium";
    } else {
      severity = "low";
    }

    conflicts.push({
      systems: [result.systemA, result.systemB],
      aspect: result.aspect,
      descriptions: [result.detail],
      severity,
      possibleCause: inferConflictCause(result),
    });
  }

  return conflicts;
}

/** 推断冲突可能原因 */
function inferConflictCause(result: CrossCheckResult): string {
  if (result.aspect.includes("旺衰") || result.aspect.includes("主星")) {
    return "可能因时辰边界导致排盘差异，建议核查出生时间精度";
  }
  if (result.aspect.includes("六亲") || result.aspect.includes("条文")) {
    return "两套数术体系对六亲信息推演路径不同，属正常学术分歧，以铁板条文为六亲主参考";
  }
  if (result.aspect.includes("大运") || result.aspect.includes("大限")) {
    return "大运/大限起算口径不同（八字按节气、紫微按五行局），需对齐年龄区间后比较";
  }
  if (result.aspect.includes("方位") || result.aspect.includes("用神")) {
    return "五行方位映射口径差异，建议以八字用神方位为基准修正皇极方位分";
  }
  return "系统间推演逻辑差异，需结合命理学原理综合判断";
}

// ============================================================
// 四、置信度计算
// ============================================================

function calculateOverallConfidence(
  systemScores: Record<string, number>,
  crossResults: CrossCheckResult[],
  conflicts: ConflictItem[],
): number {
  // 基础分 = 各系统内部一致性平均分
  const scores = Object.values(systemScores);
  const availableScores = scores.filter((s) => s > 0);
  if (availableScores.length === 0) return 0;

  let base = availableScores.reduce((a, b) => a + b, 0) / availableScores.length;

  // 交叉验证通过率调整
  const validCross = crossResults.filter((r) => r.confidence > 0);
  if (validCross.length > 0) {
    const passRate = validCross.filter((r) => r.consistent).length / validCross.length;
    // 通过率在0.5-1.0之间时给予+0~+8的加成，且至少需要3项交叉验证
    const crossBonus = validCross.length >= 3 ? Math.max(0, (passRate - 0.5) * 16) : 0;
    base += crossBonus;
  }

  // 冲突惩罚
  for (const conflict of conflicts) {
    const penalty = conflict.severity === "high" ? 25 : conflict.severity === "medium" ? 12 : 5;
    base -= penalty;
  }

  return Math.max(0, Math.min(100, Math.round(base)));
}

// ============================================================
// 五、建议生成
// ============================================================

function generateSuggestions(
  internalIssues: string[],
  conflicts: ConflictItem[],
  systemScores: Record<string, number>,
): string[] {
  const suggestions: string[] = [];

  // 系统缺失建议
  const missingSystems = Object.entries(systemScores)
    .filter(([, score]) => score === 0)
    .map(([name]) => name);
  if (missingSystems.length > 0) {
    suggestions.push(`以下系统数据缺失，建议补充：${missingSystems.join("、")}`);
  }

  // 内部问题建议
  if (internalIssues.length > 0) {
    suggestions.push("检测到系统内部问题：");
    for (const issue of internalIssues.slice(0, 5)) {
      suggestions.push(`  - ${issue}`);
    }
  }

  // 高严重度冲突建议
  const highConflicts = conflicts.filter((c) => c.severity === "high");
  if (highConflicts.length > 0) {
    suggestions.push(`发现${highConflicts.length}处严重矛盾，建议优先排查：`);
    for (const c of highConflicts) {
      suggestions.push(`  - [${c.systems.join(" vs ")}] ${c.aspect}：${c.possibleCause}`);
    }
  }

  // 系统评分偏低建议
  const weakSystems = Object.entries(systemScores)
    .filter(([, score]) => score > 0 && score < 60)
    .map(([name, score]) => `${name}(${score}分)`);
  if (weakSystems.length > 0) {
    suggestions.push(`以下系统内部一致性偏低：${weakSystems.join("、")}，结论仅供参考`);
  }

  if (suggestions.length === 0) {
    suggestions.push("各系统内部一致且交叉验证通过，综合结论可信度较高");
  }

  return suggestions;
}

// ============================================================
// 六、时辰反推建议（简化版，完整版见 time_rectification.ts）
// ============================================================

function suggestTimeRectification(
  report: FullXMSYReport,
  knownEvents: LifeEvent[],
): TimeRectificationSuggestion | undefined {
  const sensitivity = report.sensitivity;
  const stability = report.stability;

  // 无边界敏感性则不触发
  if (!sensitivity?.isMoonNearBoundary && (stability?.stabilityScore ?? 100) >= 85) {
    return undefined;
  }

  // 从 inputData 提取当前时辰
  const birthStr = report.inputData.birthDateTime;
  const birthHour = new Date(birthStr).getHours();
  const currentShichen = Math.floor(((birthHour + 1) % 24) / 2);

  // 建议前后移一个时辰：太阴距下个宫限边界近则建议后移，否则前移
  const distToNext = sensitivity?.moon?.distance_to_next_palace_boundary ?? 15;
  const suggestedHour = distToNext < 7.5
    ? (currentShichen + 1) % 12
    : (currentShichen - 1 + 12) % 12;

  const evidence: string[] = [];
  if (sensitivity?.isMoonNearBoundary) {
    evidence.push(`太阴距宫限边界仅${sensitivity.moon?.distance_to_next_palace_boundary.toFixed(2)}度，存在交宫风险`);
  }
  if ((stability?.stabilityScore ?? 100) < 85) {
    evidence.push(`命盘稳定性评分${stability?.stabilityScore}%，±15分钟内格局可能变化`);
  }
  evidence.push(`已知事件${knownEvents.length}条，建议用于时辰反推校验`);

  return {
    currentHour: currentShichen,
    suggestedHour,
    confidence: Math.round((stability?.stabilityScore ?? 50)),
    evidence,
  };
}

// ============================================================
// 七、主验证函数
// ============================================================

/**
 * 执行完整的多系统验证
 *
 * 流程：
 *   1. 检查各系统内部是否自洽
 *   2. 运行交叉验证规则
 *   3. 检测系统间冲突
 *   4. 综合计算置信度
 *   5. 生成改进建议
 *   6. 置信度低时触发时辰反推与诊断路径
 */
export function runVerification(request: VerificationRequest): VerificationResult {
  const { localResults: report, knownEvents } = request;

  // 1. 各系统内部一致性检查
  /**
   * B4403 —— **逐体系降级**：某个体系的对象"形状对、内容半截"（例如只有 `{ok:1}`）时，
   * 原来的 `checkXConsistency()` 会抛错 ⇒ 整个 `/api/analyze/cross-validation` 变 **500**
   * （实测 `{report:{baziScoring:{ok:1}}}` → 500 `Ejwf001`），而其它四个体系本来是可以验的。
   *
   * 现在：单体系异常 ⇒ 该体系记 `score 0` + 明确 issue（**登记而不是静默**），其余照常。
   * 与「逐项降级必须登记」同口径（B4090 系列）。
   */
  const safeCheck = (name: string, fn: () => SystemCheckResult): SystemCheckResult => {
    try {
      return fn();
    } catch (e) {
      return { score: 0, issues: [`该体系数据结构不完整，已跳过检查（${(e as Error)?.message?.slice(0, 60) ?? '未知错误'}）`] };
    }
  };
  const systemChecks: Record<string, SystemCheckResult> = {
    "八字": safeCheck("八字", () => checkBaziConsistency(report)),
    "紫微": safeCheck("紫微", () => checkZiweiConsistency(report)),
    "铁板": safeCheck("铁板", () => checkTiebanConsistency(report)),
    "邵子": safeCheck("邵子", () => checkShaoziConsistency(report)),
    "皇极": safeCheck("皇极", () => checkHuangjiConsistency(report)),
  };

  const systemScores: Record<string, number> = {};
  const allIssues: string[] = [];
  for (const [name, check] of Object.entries(systemChecks)) {
    systemScores[name] = check.score;
    allIssues.push(...check.issues.map((issue) => `[${name}] ${issue}`));
  }

  // 2. 交叉验证
  const crossResults: CrossCheckResult[] = [];
  for (const rule of CROSS_VALIDATION_RULES) {
    try {
      const result = rule.validate(report);
      if (result) {
        crossResults.push(result);
      }
    } catch (err) {
      // 单条规则失败不影响整体流程
      console.warn(`交叉验证规则"${rule.name}"执行失败：`, err);
    }
  }

  // 3. 冲突检测
  const conflicts = detectConflicts(crossResults);

  // 4. 置信度计算
  const overallConfidence = calculateOverallConfidence(systemScores, crossResults, conflicts);

  // 5. 生成建议
  const suggestions = generateSuggestions(allIssues, conflicts, systemScores);

  // 6. 时辰反推建议
  let timeRectification: TimeRectificationSuggestion | undefined;
  if (overallConfidence < 70 && knownEvents && knownEvents.length > 0) {
    timeRectification = suggestTimeRectification(report, knownEvents);
  }

  // 7. 诊断路径
  let diagnosisPath: DiagnosisStep[] | undefined;
  if (overallConfidence < 55) {
    diagnosisPath = runDiagnosis(request);
  }

  return {
    overallConfidence,
    systemScores,
    crossValidation: crossResults,
    conflicts,
    suggestions,
    timeRectification,
    diagnosisPath,
  };
}

// ============================================================
// 八、诊断路径生成
// ============================================================

/**
 * 生成逐步诊断路径，定位置信度低的根因
 *
 * 诊断步骤：
 *   1. 出生时间确定性检查
 *   2. 命盘稳定性检查
 *   3. 排盘算法置信度检查
 *   4. 规则覆盖率检查
 *   5. 事件映射质量检查
 *   6. 系统间一致性检查
 *   7. 多系统收敛性检查
 */
export function runDiagnosis(request: VerificationRequest): DiagnosisStep[] {
  const { localResults: report } = request;
  const steps: DiagnosisStep[] = [];
  let stepNum = 1;

  // Step 1: 出生时间确定性
  const diagnosis = report.diagnosis;
  const birthTimeConf = diagnosis?.scores.birth_time_confidence ?? 50;
  if (birthTimeConf < 50) {
    steps.push({
      step: stepNum++,
      check: "出生时间确定性",
      result: "fail",
      detail: `出生时间置信度${birthTimeConf}，低于阈值50，排盘基础可能不可靠`,
      nextAction: "建议收集更多已知事件进行时辰反推",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "出生时间确定性",
      result: "pass",
      detail: `出生时间置信度${birthTimeConf}，基础可靠`,
      nextAction: "继续检查命盘稳定性",
    });
  }

  // Step 2: 命盘稳定性
  const stabilityScore = report.stability?.stabilityScore ?? 100;
  const instabilityFactors = report.stability?.instabilityFactors ?? [];
  if (stabilityScore < 85) {
    steps.push({
      step: stepNum++,
      check: "命盘稳定性（±15分钟）",
      result: "warning",
      detail: `稳定性评分${stabilityScore}%，不稳定因素：${instabilityFactors.slice(0, 3).join("；")}`,
      nextAction: "检查太阴交宫敏感性，必要时进行时辰微调",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "命盘稳定性（±15分钟）",
      result: "pass",
      detail: `稳定性评分${stabilityScore}%，格局在时间微扰下稳定`,
      nextAction: "继续检查算法置信度",
    });
  }

  // Step 3: 排盘算法置信度
  const algoConf = diagnosis?.scores.algorithm_confidence ?? 50;
  if (algoConf < 50) {
    steps.push({
      step: stepNum++,
      check: "排盘算法置信度",
      result: "warning",
      detail: `算法置信度${algoConf}，可能存在四余算法或星宿配置选择问题`,
      nextAction: "检查SystemVersionConfig中的siyuAlgorithm和mansionSystem配置",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "排盘算法置信度",
      result: "pass",
      detail: `算法置信度${algoConf}，排盘参数合理`,
      nextAction: "继续检查规则覆盖率",
    });
  }

  // Step 4: 规则覆盖率
  const ruleCoverage = diagnosis?.scores.rule_coverage ?? 50;
  const ruleCatalogCov = diagnosis?.scores.ruleCatalogCoverage ?? 50;
  if (ruleCoverage < 40 || ruleCatalogCov < 40) {
    steps.push({
      step: stepNum++,
      check: "规则库覆盖率",
      result: "warning",
      detail: `规则覆盖率${ruleCoverage}%，规则目录覆盖${ruleCatalogCov}%，证据激活不足`,
      nextAction: "扩充规则库或检查conditionSchema匹配逻辑",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "规则库覆盖率",
      result: "pass",
      detail: `规则覆盖率${ruleCoverage}%，规则目录覆盖${ruleCatalogCov}%`,
      nextAction: "继续检查事件映射质量",
    });
  }

  // Step 5: 事件映射质量
  const eventMapping = diagnosis?.scores.event_mapping_quality ?? null;   // B4495：null = 未测，不再用 50 占位
  const historyFit = diagnosis?.scores.historical_fit_score;
  if (eventMapping === null) {
    steps.push({
      step: stepNum++,
      check: "事件映射质量",
      result: "skip",
      detail: "未提供历史回测样本（0 条大事）⇒ 事件映射质量未测，本步不作结论",
      nextAction: "在校准/回测面板录入 ≥2 条已发生大事后再评估",
    });
  } else if (eventMapping < 50) {
    steps.push({
      step: stepNum++,
      check: "事件映射质量",
      result: "warning",
      detail: `事件映射质量${eventMapping}，已知事件与推演结论对应关系较弱`,
      nextAction: "检查event_inference_engine的事件类型映射与时间窗口设置",
    });
  } else if (historyFit !== null && historyFit !== undefined && historyFit < 50) {
    steps.push({
      step: stepNum++,
      check: "历史事件拟合度",
      result: "warning",
      detail: `历史事件拟合度${historyFit}，回测命中率偏低`,
      nextAction: "检查回测校准因子calibrationFactor，或考虑时辰修正",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "事件映射质量",
      result: "pass",
      detail: `事件映射质量${eventMapping}，历史拟合${historyFit ?? "N/A"}`,
      nextAction: "继续检查系统间一致性",
    });
  }

  // Step 6: 系统间一致性
  const crossResults = CROSS_VALIDATION_RULES
    .map((rule) => {
      try {
        return rule.validate(report);
      } catch {
        return null;
      }
    })
    .filter((r): r is CrossCheckResult => r !== null);

  const failCount = crossResults.filter((r) => !r.consistent).length;
  if (failCount > crossResults.length * 0.5) {
    steps.push({
      step: stepNum++,
      check: "系统间交叉一致性",
      result: "fail",
      detail: `${failCount}/${crossResults.length}项交叉验证未通过，系统间矛盾严重`,
      nextAction: "逐项排查冲突原因，优先处理high级别冲突",
    });
  } else if (failCount > 0) {
    steps.push({
      step: stepNum++,
      check: "系统间交叉一致性",
      result: "warning",
      detail: `${failCount}/${crossResults.length}项交叉验证未通过`,
      nextAction: "检查未通过项的严重程度，medium/low级别可标注后输出",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "系统间交叉一致性",
      result: "pass",
      detail: `${crossResults.length}项交叉验证全部通过`,
      nextAction: "继续检查多系统收敛性",
    });
  }

  // Step 7: 多系统收敛性
  const availableSystems = ["baziScoring", "ziweiChart", "tiebanResult", "shaoziResult", "huangjiResult"]
    .filter((key) => (report as unknown as Record<string, unknown>)[key] !== undefined);

  if (availableSystems.length >= 3) {
    steps.push({
      step: stepNum++,
      check: "多系统收敛性",
      result: "pass",
      detail: `${availableSystems.length}个系统均有数据，满足交叉验证条件`,
      nextAction: "诊断完成，根据上述步骤结果调整报告输出策略",
    });
  } else {
    steps.push({
      step: stepNum++,
      check: "多系统收敛性",
      result: "warning",
      detail: `仅${availableSystems.length}个系统有数据，交叉验证覆盖不足`,
      nextAction: "补充缺失系统的排盘数据后重新验证",
    });
  }

  return steps;
}

