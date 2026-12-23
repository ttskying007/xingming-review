/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  SystemVersionConfig, AstroChart, PatternMatch, AuditTraceNode,
  DomainAnalysis, FullXMSYReport, SensitivityStatus, CompatibilityAnalysis,
  MoonDetailedStatus, AnnualEvidence, KnownHistoryEvent, RealityContext,
  EventInferenceResult, DomainDetail, YearMonthlyBreakdown, SCORABLE_VERIFICATIONS
} from "./types.ts";
import { RULE_BASE, ALL_SCORABLE_RULES } from "./rule_base.ts";
/** B4226：模块跳过的原因分类（表缺项=确定性 / 引擎异常=瞬时）——瞬时失败不许被缓存固化 */
import { classifySkipCause } from "./common/skip_cause.ts";
import { MANSION_CONFIG } from "./mansion_config.ts";
import { diagnoseMismatch } from "./diagnosis_engine.ts";
import { deriveReportGates } from "./report_gate_engine.ts";
import { buildNatalEvidence } from "./natal_evidence_engine.ts";
import { buildAnnualEvidence } from "./annual_evidence_engine.ts";
import { executeRule } from "./rule_executor.ts";
import { perfStart, perfEnd } from "./utils/perf_logger.ts";
import { compileDetailedReading } from "./detailed_reading_engine.ts";
import { runBirthTimeRectification } from "./rectification_engine.ts";
import { compileFullPeriodReading } from "./period_reading_engine.ts";
import { solarToLunar } from "./date_selection_engine.ts";
import { SiyuAlgorithmEngine } from "./siyu_algorithm_engine.ts";
import { BoundarySensitivityEngine } from "./boundary_sensitivity_engine.ts";
import { ConflictResolutionEngine } from "./conflict_resolution_engine.ts";
import { evaluateChildrenFertility } from "./children_fertility_engine.ts";
import { calculateMonthlyTriggers } from "./monthly_trigger_engine.ts";
import { getTwelveChangsheng, getTenGod, calculatePalaceShensha } from "./bazi/bazi_engine.ts";
import { calculateLifecycle } from "./lifecycle_engine.ts";
import { EventInferenceEngine, inferAnnualEventsCached } from "./event_inference_engine.ts";
import { BRANCHES } from "./constants.ts";
import logger from "../utils/logger.ts";
import { detectGuolaoPatterns } from "./guolao_patterns.ts";
import { calculateAllLimitTiyong } from "./limit_tiyong.ts";
import { generatePatternReport } from "./pattern_report.ts";
import { generateCrossSystemReport } from "./cross_system_integration.ts";
import { secondaryEvidenceFor } from "./cross_system/secondary_evidence.ts";
import { modernInterpretationFor } from "./domain_interpretation.ts";
import { buildDomainEvidenceRefs } from "./cross_system/domain_evidence_refs.ts";
import { combineAdvisoryConsensus } from "./cross_system/secondary_consensus.ts";
import { buildTemporalEvidence } from "./cross_system/temporal_evidence.ts";
// ── Runners（引擎调度层） ────────────────────────────────────────
import { runQizheng } from "./runners/qizheng_runner.ts";
import { buildXianlunSummary, buildRecentYears } from "./qizheng/qizheng_xianlun_report.ts";   // B4586/B4632
import { calculateTrueSolarTime, getUtcFromLocal } from "./astro_ephemeris.ts";
import { checkDaylightSavingFromString } from "./bazi/bazi_daylight_saving.ts";
import { runBazi } from "./runners/bazi_runner.ts";
import { runZiwei } from "./runners/ziwei_runner.ts";
import { runTieban } from "./runners/tieban_runner.ts";
import { runShaozi } from "./runners/shaozi_runner.ts";
import { runHuangji } from "./runners/huangji_runner.ts";
import { runDading } from "./runners/dading_runner.ts";
import { runFengshui } from "./runners/fengshui_runner.ts";
import { runQimen } from "./runners/qimen_runner.ts";
import { castByTime, type LiuyaoChart } from "./liuyao/liuyao_engine.ts";

// ── 子引擎重导出（向后兼容） ──────────────────────────────────────
export {
  getJulianDate, determineDayNight, calculateSevenRegulators,
  checkStarState, locatePalaceAndMansion,
  STAR_ELEMENTS_MAP, ELEMENT_GENERATES_MAP, ELEMENT_OVERCOMES_MAP,
  calculateEnnYongChouNan, getSeasonalStrength, calculateYunuRelations,
  calculateTenGanHuaYao, calculateAspects69, generateAstroChart,
} from "./processor_natal.ts";
export {
  calculateBaziLimitTimeline, calculateDongweiLimitTimeline,
  calculateDongweiPalaceLimitTimeline, calculateSimulatedTimeline,
} from "./processor_limit.ts";
export { calculateAnnualTransitChart } from "./processor_annual.ts";

// 子引擎导入（内部使用）
import { generateAstroChart, locatePalaceAndMansion } from "./processor_natal.ts";
import { calculateBaziLimitTimeline, calculateSimulatedTimeline } from "./processor_limit.ts";
import { calculateAnnualTransitChart } from "./processor_annual.ts";

// ═══════════════════════════════════════════════════════════════════
//  公共辅助函数
// ═══════════════════════════════════════════════════════════════════

export function testMoonBoundary(chart: AstroChart): SensitivityStatus {
  const moonLong = chart.stars["太阴"].longitude;
  const currentPalIndex = Math.floor(moonLong / 30);
  const boundaryLong = currentPalIndex * 30;
  const nextBoundaryLong = (currentPalIndex + 1) * 30;
  const dist1 = Math.abs(moonLong - boundaryLong);
  const dist2 = Math.abs(moonLong - nextBoundaryLong);
  const minDistance = Math.min(dist1, dist2);
  const isMoonNearBoundary = minDistance <= 1.0;
  const affectedPalaces: string[] = [];
  if (isMoonNearBoundary) {
    affectedPalaces.push(chart.stars["太阴"].palaceName);
    const mapBranches = ["戌","酉","申","未","午","巳","辰","卯","寅","丑","子","亥"];
    const idx = mapBranches.indexOf(chart.stars["太阴"].palaceName);
    affectedPalaces.push(mapBranches[(idx - 1 + 12) % 12], mapBranches[(idx + 1) % 12]);
  }
  let boundaryAnalysis = `太阴距离地盘宫限界的弧度为 ${minDistance.toFixed(2)}°。`;
  if (isMoonNearBoundary) {
    boundaryAnalysis += " 太阴极度处于交宫敏感临界期，可能导致身宫属性和命运心性发生双重摇摆，断语常有多重矛盾倾向（需要综合消解）。";
  } else {
    boundaryAnalysis += " 太阴在宫舍中心，根基厚重，性质单一纯正。";
  }
  // B950：按 chart.mansionSystem 取宿度表（原硬编码 CLASSICAL_LIMIT；同文件 :384 已用 config.mansionSystem，
  // 此处一致化——非默认体系下 spanArc 与本命宿度框架不符会致边界判定失真）
  const mansionList = MANSION_CONFIG[chart.mansionSystem ?? 'CLASSICAL_LIMIT'] ?? MANSION_CONFIG.CLASSICAL_LIMIT;
  const matchedM = mansionList.find(m => m.name === chart.stars["太阴"].mansionName) || mansionList[0];
  const distance_to_next_mansion_boundary = Number((matchedM.spanArc - chart.stars["太阴"].mansionDegreeIn宿).toFixed(2));
  const distance_to_next_palace_boundary = Number((30 - (moonLong % 30)).toFixed(2));
  const is_near_mansion_boundary = chart.stars["太阴"].mansionDegreeIn宿 <= 1.0 || (matchedM.spanArc - chart.stars["太阴"].mansionDegreeIn宿) <= 1.0;
  const is_near_palace_boundary = (moonLong % 30) <= 1.0 || (30 - (moonLong % 30)) <= 1.0;
  const confidence_penalty = is_near_palace_boundary ? 10 : (is_near_mansion_boundary ? 5 : 0);
  const moonDetailed: MoonDetailedStatus = {
    longitude: moonLong, mansion: chart.stars["太阴"].mansionName,
    degree_in_mansion: chart.stars["太阴"].mansionDegreeIn宿, palace: chart.stars["太阴"].palaceName,
    distance_to_next_mansion_boundary, distance_to_next_palace_boundary,
    is_near_mansion_boundary, is_near_palace_boundary, confidence_penalty
  };
  return { isMoonNearBoundary, moonDistanceToBoundary: Number(minDistance.toFixed(2)), affectedPalaces, boundaryAnalysis, moon: moonDetailed };
}

export function testChartStability(
  dateTimeStr: string, longitude: number, latitude: number,
  config: SystemVersionConfig, timeZone: string = "Asia/Shanghai",
  gender: string = "男", maritalStatus: string = "未婚"
): CompatibilityAnalysis & { detailShifts: string[]; nearestPalaceBoundaryMinutes: number; nearestMansionBoundaryMinutes: number } {
  return BoundarySensitivityEngine.calculateStability(dateTimeStr, longitude, latitude, config,
    generateAstroChart, timeZone, gender, maritalStatus);
}

export function evaluatePatterns(chart: AstroChart): PatternMatch[] {
  const matched: PatternMatch[] = [];
  for (const r of ALL_SCORABLE_RULES) {
    if (!r.canScore || !SCORABLE_VERIFICATIONS.has(r.sourceVerification)) continue;
    const evidence = executeRule(r, { chart, layer: "natal" });
    if (evidence) {
      matched.push({
        ruleId: r.ruleId, ruleName: r.chapter + "·" + r.originalText.slice(0, 8),
        isPure: true, matchedExcerpt: r.originalText,
        confidence: evidence.confidence, scoreDelta: evidence.scoreDelta,
        evidence: evidence.computedFacts.join("; ")
      });
    }
  }
  return matched;
}

function addMinutesToLocalIso(localIso: string, minutes: number): string {
  const normalized = localIso.replace(" ", "T");
  const [datePart, timePart] = normalized.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const timeClean = timePart.split(".")[0];
  const [hh, mm, ss = 0] = timeClean.split(":").map(Number);
  const temp = new Date(Date.UTC(y, m - 1, d, hh, mm, Number(ss)));
  temp.setUTCMinutes(temp.getUTCMinutes() + minutes);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${temp.getUTCFullYear()}-${pad(temp.getUTCMonth() + 1)}-${pad(temp.getUTCDate())} ${pad(temp.getUTCHours())}:${pad(temp.getUTCMinutes())}:${pad(temp.getUTCSeconds())}`;
}

function calculateSynthesisScore(scores: { qizheng?: number; bazi?: number; ziwei?: number; huangji?: number; tieban?: number; shaozi?: number }): number {
  const weights = { qizheng: 0.20, bazi: 0.25, ziwei: 0.20, huangji: 0.15, tieban: 0.10, shaozi: 0.10 };
  let totalWeight = 0, weightedSum = 0;
  for (const [key, weight] of Object.entries(weights)) {
    const score = scores[key as keyof typeof scores];
    if (typeof score === "number" && !isNaN(score)) { weightedSum += score * weight; totalWeight += weight; }
  }
  if (totalWeight === 0) return 0;
  return Math.round((weightedSum / totalWeight) * 100) / 100;
}

// ═══════════════════════════════════════════════════════════════════
//  12. 编译完整命盘分析报告 (compileFullReport) — 公共 API 不变
// ═══════════════════════════════════════════════════════════════════

export function compileFullReport(
  dateTimeStr: string, longitude: number, latitude: number,
  config: SystemVersionConfig, timeZone: string = "Asia/Shanghai",
  gender: string = "男", maritalStatus: string = "未婚",
  reality?: RealityContext, knownEvents?: KnownHistoryEvent[],
  extraBirthData?: {
    fatherAge?: number; motherAge?: number; lunarMonth?: number; lunarDay?: number;
    knownKinship?: import("./tieban/tieban_engine.ts").KnownKinship;
    useTraditionalBaguaJiaze?: boolean;
    /** B213：显式性别（male/female）；缺省时由主流程 mappedGender 兜底透传 runShaozi */
    gender?: "male" | "female";
  }
): FullXMSYReport {
  perfStart('[perf] compileFullReport 总计');
  let activeTimeStr = dateTimeStr;
  let activeConfig = { ...config };
  let savedRectificationReport: FullXMSYReport["rectificationReport"] | undefined;
  let originalBirthDateTime: string | undefined;

  for (let iteration = 0; iteration < 2; iteration++) {
    const isFirstPass = iteration === 0 && !activeConfig.isRectifiedRebuild;
    const report = _compileFullReportOnce(
      activeTimeStr, longitude, latitude, activeConfig, timeZone, gender,
      maritalStatus, reality, knownEvents, isFirstPass, extraBirthData
    );
    if (!isFirstPass || !report._pendingRectification) {
      if (savedRectificationReport) report.rectificationReport = savedRectificationReport;
      if (originalBirthDateTime) report.inputData.originalBirthDateTime = originalBirthDateTime;
      perfEnd('[perf] compileFullReport 总计');
      return report;
    }
    const rectReport = report.rectificationReport;
    if (rectReport && rectReport.isConclusive &&
        (rectReport.bestTimeOffset !== 0 ||
         rectReport.bestMansionSystem !== activeConfig.mansionSystem ||
         rectReport.bestSiyuAlgorithm !== activeConfig.siyuAlgorithm)) {
      savedRectificationReport = rectReport;
      originalBirthDateTime = activeTimeStr;
      activeTimeStr = addMinutesToLocalIso(activeTimeStr, rectReport.bestTimeOffset);
      activeConfig = { ...activeConfig, mansionSystem: rectReport.bestMansionSystem,
        siyuAlgorithm: rectReport.bestSiyuAlgorithm, isRectifiedRebuild: true };
      continue;
    }
    perfEnd('[perf] compileFullReport 总计');
    return report;
  }
  perfEnd('[perf] compileFullReport 总计');
  return _compileFullReportOnce(activeTimeStr, longitude, latitude, activeConfig, timeZone, gender, maritalStatus, reality, knownEvents, false);
}

// ═══════════════════════════════════════════════════════════════════
//  单次编译 pass（最多被外层调用两次：原始 + 校正）
// ═══════════════════════════════════════════════════════════════════

function _compileFullReportOnce(
  dateTimeStr: string, longitude: number, latitude: number,
  config: SystemVersionConfig, timeZone: string, gender: string,
  maritalStatus: string, reality: RealityContext | undefined,
  knownEvents: KnownHistoryEvent[] | undefined, runRectification: boolean,
  extraBirthData?: {
    fatherAge?: number; motherAge?: number; lunarMonth?: number; lunarDay?: number;
    knownKinship?: import("./tieban/tieban_engine.ts").KnownKinship;
    useTraditionalBaguaJiaze?: boolean;
    /** B213：显式性别（male/female）；缺省时由主流程 mappedGender 兜底透传 runShaozi */
    gender?: "male" | "female";
  }
): FullXMSYReport & { _pendingRectification?: boolean } {

  // ── 1. 引擎调度：通过 Runners 调用各引擎 ──────────────────────
  const { chart } = runQizheng(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus);
  const sensitivity = testMoonBoundary(chart);
  const stability = testChartStability(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus);

  const birthDate = new Date(dateTimeStr);
  const mappedGender: "male" | "female" = gender === "女" || gender === "female" ? "female" : "male";
  const baziChart = chart.bazi;

  // B1049【DST 口径对齐】中国夏令时（1986-1991）期间钟面拨快 1 小时：
  //   真实地方钟表时 = 输入钟面时 − 1h。八字引擎内部已按 DST 校正（bazi_daylight_saving），
  //   而紫微/农历转换此前直接用原始钟表时 ⇒ 夏令时出生者时辰（及跨零点的农历日）可差 1 小时/1 天。
  //   此处按**同一校勘区间**（B311）生成 DST 校正后的本地钟表时刻，供紫微与农历转换使用。
  let dstAdjustedBirthDate = birthDate;
  try {
    const dst = checkDaylightSavingFromString(dateTimeStr);
    if (dst.isDST) dstAdjustedBirthDate = new Date(birthDate.getTime() - 3600_000);
  } catch { /* 校正失败保持原值（不抛错、不影响排盘） */ }

  // 公历→农历转换（供紫微/邵子共用）；isLeap 必须透传（B597：闰月主链安星/附表6 闰月行依赖
  let _lunarDate: { year: number; month: number; day: number; isLeap?: boolean } | undefined;
  try { _lunarDate = solarToLunar(dstAdjustedBirthDate); } catch (e) { logger.warn("processor", "[邵子] solarToLunar转换失败，农历数据跳过：", e); }

  // ── 各引擎 Runner 调度（性能打点：定位命理 10s+ 热点） ─────────────────
  perfStart('[perf] runBazi');
  const baziR = runBazi(baziChart, birthDate, mappedGender, longitude, latitude);
  perfEnd('[perf] runBazi');
  perfStart('[perf] runZiwei');
  // B1048【口径对齐】紫微时辰基准与八字/七政统一：开启真太阳时（默认）时，
  //   以**真太阳时**推导时辰索引；关闭时保留钟表时（原行为）。
  let ziweiTrueSolarHour: number | undefined;
  if (config?.useTrueSolarTime !== false) {
    try {
      const { trueSolarClockDecimal } = calculateTrueSolarTime(getUtcFromLocal(dateTimeStr, timeZone), longitude);
      ziweiTrueSolarHour = Math.floor((((trueSolarClockDecimal % 24) + 24) % 24 + 1) % 24 / 2);
    } catch { ziweiTrueSolarHour = undefined; }
  }
  const ziweiR = runZiwei(dstAdjustedBirthDate, baziChart, config, mappedGender, _lunarDate, ziweiTrueSolarHour);
  perfEnd('[perf] runZiwei');
  perfStart('[perf] runTieban');
  const tiebanR = runTieban(baziChart, birthDate, { knownKinship: extraBirthData?.knownKinship, useTraditionalBaguaJiaze: extraBirthData?.useTraditionalBaguaJiaze, gender: mappedGender }, _lunarDate);
  perfEnd('[perf] runTieban');
  perfStart('[perf] runShaozi');
  // B1054：邵子考刻（getKeIndex 刻分）以 DST 校正后日期为准——实证 1991-07-19 14:30 出生
  // raw curKe%8=6 vs 校正后=2（偏 4 刻）；年/农历不受影响（DST 不跨年、农历已共用校正 _lunarDate）
  // B213：邵子 B1205-B1216 族（寿元/流年扫描/大运干支/流年卦/神煞流年）受 birthData.gender 门控，
  // 而 runner 只读 extraBirthData?.gender——主流程 mappedGender 未透传致默认路径整族静默跳过（B208 主源产 0 窗）。
  const shaoziR = runShaozi(baziChart, dstAdjustedBirthDate, _lunarDate, { ...extraBirthData, gender: extraBirthData?.gender ?? mappedGender });
  perfEnd('[perf] runShaozi');
  perfStart('[perf] runHuangji');
  // B1055：皇极命卦/月卦以 DST 校正后日期为准——实证 1991-07-19 01:30（DST）
  // raw hourToShichenOrder(1)=2(丑) vs 校正 00:30→1(子)，15:00 边界 9 vs 8 同偏；
  // 年/日跨年跨日由校正日期本身承载（与八字日柱同基准）
  const huangjiR = runHuangji(dstAdjustedBirthDate, baziR.baziScoring);
  perfEnd('[perf] runHuangji');
  perfStart('[perf] runDading');
  const dadingR = runDading(baziChart, birthDate, { gender: mappedGender === "female" ? "女" : "男" });
  perfEnd('[perf] runDading');

  const { baziScoring, comprehensiveBaziReport, numingResult, hourSensitivity,
    femaleDestinyResult, annualReadings: baziAnnualReadings, liuqinDeepResult,
    liuqinTonghuiNotes,
    liuqinShenfengResult, shangguanShilunResult, shenruoResult, jinbuhuanResult, jiechiResult, luoyiResult, bingyuanResult, juan6JibingResult, juan6XiongdiResult, daijiResult, xingqiResult, piaodangResult, wuyinResult, nvmingResult, yuejianResult, sigongResult, yaquanNvResult, yaquanNanResult, jiangmingResult, siyanResult, jinshenResult, siyan2Result, siyan3Result, congshaResult, wuyanResult, shishangResult, xijiPianResult, guiluResult, gufaFumingResult, gufaFemaleResult, dayunFullReport } = baziR;
  const { ziweiChart, ziweiDayunReports, ziweiPatterns, ziweiJiazhao, ziweiZihua,
    ziweiPalaceFlying, ziweiFlyingStar, palaceTransforms, taiweiReadings,
    multiLevelFlyingStar, ziweiTransit: ziweiTransitResult, ziweiXiaoxian: ziweiXiaoxianResult,
    ziweiXiantianHoutian: ziweiXiantianHoutianResult, ziweiGusuiReadings: ziweiGusuiReadingsResult,
    ziweiRelatives: ziweiRelativesResult, ziweiSanqiNotes, ziweiCareerNotes, ziweiGukeZaboNotes,
    ziweiXiaoshiNotes, ziweiBaiziNotes, ziweiNvmingGusui, ziweiNanmingJue } = ziweiR; // B2459 注记字段贯通+B2648 女命骨髓赋+B2672 男命天府诀
  const { tiebanResult } = tiebanR;
  const { shaoziResult } = shaoziR;
  const { huangjiResult, huangjiBaziIntegration } = huangjiR;
  const { dadingResult, dadingError } = dadingR;

  // ── 风水 & 奇门 Runner 调度 ─────────────────────────────────────
  let fengshuiResult: ReturnType<typeof runFengshui> | undefined;
  try {
    fengshuiResult = runFengshui({ latitude, longitude, year: birthDate.getFullYear() });
  } catch (err) { logger.warn('processor', '风水Runner调用失败，已跳过：', err); }

  let qimenResult: ReturnType<typeof runQimen> | undefined;
  try {
    // B1058：时家奇门以 DST 校正后日期为准——实证 1991-07-19 13:30（DST）
    // raw 时干支=辛未 vs 校正 12:30=庚午（整柱变、全盘不同）；跨日由校正日期承载（与八字日柱同基准）
    qimenResult = runQimen({
      year: dstAdjustedBirthDate.getFullYear(),
      month: dstAdjustedBirthDate.getMonth() + 1,
      day: dstAdjustedBirthDate.getDate(),
      hour: dstAdjustedBirthDate.getHours(),
    });
  } catch (err) { logger.warn('processor', '奇门Runner调用失败，已跳过：', err); }

  // ── 2. 本命格局识别与冲突消解 ──────────────────────────────────
  const rawPatterns = evaluatePatterns(chart);
  const { purifiedPatterns, auditLogs } = ConflictResolutionEngine.resolve(rawPatterns, chart);
  chart.guolaoPatterns = detectGuolaoPatterns(chart);

  // ── 3. 大限时间轴 ──────────────────────────────────────────────
  const timeline = calculateSimulatedTimeline(chart, config.limitMode);
  const parallelTimeline = calculateBaziLimitTimeline(chart);

  // ── 4. 现实条件与事件推断 ──────────────────────────────────────
  const bYear = new Date(dateTimeStr).getFullYear();
  const formattedReality: RealityContext = {
    maritalStatus: reality?.maritalStatus || (maritalStatus as RealityContext["maritalStatus"]) || "未婚",
    marriageYear: reality?.marriageYear ? Number(reality.marriageYear) : undefined,
    spouseHasChild: reality?.spouseHasChild ? Boolean(reality.spouseHasChild) : false,
    spouseStatus: reality?.spouseStatus || "初婚",
    kidsCount: reality?.kidsCount ? Number(reality.kidsCount) : 0,
    pregnancyLossRisk: reality?.pregnancyLossRisk ? Boolean(reality.pregnancyLossRisk) : false,
    priorLossYears: reality?.priorLossYears ? reality.priorLossYears.map((y: number | string) => Number(y)) : [],
    biochemicalYears: reality?.biochemicalYears ? reality.biochemicalYears.map((y: number | string) => Number(y)) : [],
    careerSector: reality?.careerSector || "技术"
  };
  const normalizedKnownEvents = (knownEvents || []).map(e => ({
    year: Number(e.year), month: e.month ? Number(e.month) : undefined,
    eventType: (e.eventType || e.type) as KnownHistoryEvent["eventType"],
    description: e.description || "", importance: e.importance ?? 0.8, attributes: e.attributes || {}
  })).filter(e => e.year && e.eventType);

  const rawNatalEvidence = buildNatalEvidence(chart, RULE_BASE);
  const natalEvidence = rawNatalEvidence;
  const curY = new Date().getFullYear();
  const yearRange: number[] = [];
  // R5-1: 全生命周期覆盖——出生年到未来30年（上限80年，避免极端长寿命主性能瓶颈）
  const yStart = Math.min(bYear, curY - 20);
  const yEnd = Math.max(curY + 30, bYear + 80);
  for (let y = yStart; y <= yEnd; y++) yearRange.push(y);
  const rawAnnualEvidence = buildAnnualEvidence(chart, timeline, yearRange);
  perfStart('[perf] inferAnnualEvents');
  const rawEventInferenceEvents: EventInferenceResult[] = [];
  for (const tY of yearRange) rawEventInferenceEvents.push(...inferAnnualEventsCached(chart, timeline, tY, bYear, formattedReality, knownEvents || [], config));
  perfEnd('[perf] inferAnnualEvents');
  perfStart('[perf] calculateMonthlyTriggers');
  const rawMonthlyTriggersMap: Record<number, YearMonthlyBreakdown> = {};
  const zhiArray = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
  for (const tY of yearRange) rawMonthlyTriggersMap[tY] = calculateMonthlyTriggers(chart, tY, zhiArray[((tY - 1984) % 12 + 12) % 12]);
  perfEnd('[perf] calculateMonthlyTriggers');

  // ── 5. 激活大限 & 回测 ─────────────────────────────────────────
  timeline.forEach(limit => { limit.usableForHighConfidencePrediction = true; limit.timelineType = "XMSY_LIMIT_V2_CALIBRATED"; });
  parallelTimeline.forEach(limit => { limit.usableForHighConfidencePrediction = true; limit.timelineType = "XMSY_LIMIT_V2_CALIBRATED"; limit.description = `大限（并轨辅助）行至本命[${limit.palaceName}]宫，躔[${limit.mansionName}]宿，行固定步长年限。`; });
  const backtestObj = EventInferenceEngine.runBacktest(chart, timeline, normalizedKnownEvents, bYear, formattedReality, config);
  const accuracy = backtestObj?.overallExplanationAccuracy ?? null;
  const hasEvents = normalizedKnownEvents.length > 0;
  timeline.forEach(limit => {
    if (hasEvents) {
      if (accuracy !== null && accuracy >= 0.55) limit.description = `大限行至本命[${limit.palaceName}]宫，躔[${limit.mansionName}]宿。岁运引动本命天盘气场，行度主星宿度气象显彰。已通过大事校验核准（吻合度：${(accuracy * 100).toFixed(0)}%）。`;
      else limit.description = `大限行至本命[${limit.palaceName}]宫，躔[${limit.mansionName}]宿。岁运引动天盘气场。已通过大事校验，拟合度为 ${accuracy ? (accuracy * 100).toFixed(0) + "%" : "未校验"}（低于置信度阀值55%，作学术研究参考）。`;
    } else {
      limit.description = `大限行至本命[${limit.palaceName}]宫，躔[${limit.mansionName}]宿，岁运引动本命天盘气场。未输入历史大事校验，以本命原盘格局行限推算。`;
    }
  });

  // ── 6. 诊断 & 闸门 ─────────────────────────────────────────────
  const basePreliminary: Partial<FullXMSYReport> = { diagnosis: undefined, astrometricData: chart, timeline, backtest: backtestObj, natalEvidence: rawNatalEvidence, annualEvidence: rawAnnualEvidence, auditTrace: rawNatalEvidence as unknown as AuditTraceNode[] };
  const computedDiagnosis = diagnoseMismatch(basePreliminary as FullXMSYReport, RULE_BASE);
  const computedReportGates = deriveReportGates({ ...basePreliminary, diagnosis: computedDiagnosis });

  // ── 7. 闸门过滤 ────────────────────────────────────────────────
  let annualEvidence: AnnualEvidence[] = [], allInferenceEvents: EventInferenceResult[] = [], monthlyTriggersMap: Record<number, YearMonthlyBreakdown> = {};
  if (computedReportGates.canShowAnnualEvents) {
    annualEvidence = rawAnnualEvidence;
    for (const inf of rawEventInferenceEvents) {
      const copy = { ...inf };
      if (backtestObj.calibrationFactor !== 1.0) {
        // 校准缩放同步作用于 strength 并重判档位（只降不升：processor 无 annual/limit 分量，无法重判升格），保持 probability=strength 恒等契约
        const scaled = Number(Math.max(0.01, Math.min(0.99, inf.probability * backtestObj.calibrationFactor)).toFixed(3));
        copy.probability = scaled;
        if (inf.strength != null) copy.strength = scaled;
        if (inf.tier === 'key' && scaled < 0.62) copy.tier = 'manifestation';
      }
      allInferenceEvents.push(copy);
    }
    monthlyTriggersMap = rawMonthlyTriggersMap;
  } else {
    annualEvidence = yearRange.map(y => ({ year: y, eventType: "GENERAL", domain: "GENERAL", natalEvidence: [], limitEvidence: [], annualEvidence: [], monthlyEvidence: [], supportScore: 0, riskScore: 0, finalDirection: "不可断", confidence: 0 }));
  }

  const childrenFertility = evaluateChildrenFertility(chart, chart.bazi, formattedReality);
  chart.fertility = childrenFertility;
  const synthesisJudObj = EventInferenceEngine.performSynthesis(chart, "当前人生大运流年专项精密评估", backtestObj.overallExplanationAccuracy);
  const cannotConcludeObj = EventInferenceEngine.checkCannotConclude(chart, backtestObj.overallExplanationAccuracy, computedDiagnosis.status === "RULE_CATALOG_LOW", computedDiagnosis.status === "TIMING_ENGINE_WEAK");

  // ── 8. 评分 & 领域报告 ─────────────────────────────────────────
  const { baseScore, totalDelta, auditTrace, domainReports } = computeScoringAndDomains(purifiedPatterns);
  const rawFinal = Math.max(10, Math.min(100, baseScore + totalDelta));
  const list_mansion = MANSION_CONFIG[config.mansionSystem] || MANSION_CONFIG.CLASSICAL_LIMIT;
  const siyuAlgsComparison = (["罗睺","计都","紫气","月孛"] as const).map(starName => {
    const calc = (algo: string) => { const r = SiyuAlgorithmEngine.calculateStar(starName, chart.jd, algo as any); const l = locatePalaceAndMansion(r.correctedLongitude, list_mansion, chart.jd); return { longitude: Number(r.correctedLongitude.toFixed(2)), palaceName: l.palaceName, mansionName: l.mansionName, mansionDegreeIn宿: l.mansionDegreeIn宿 }; };
    return { starName, CONSTANT_DRIVE: calc("CONSTANT_DRIVE"), PULSATING_EPHEMERIS: calc("PULSATING_EPHEMERIS"), GEOCENTRIC_CORRECTED: calc("GEOCENTRIC_CORRECTED") };
  });

  // ── 9. 宫位详细分析 ────────────────────────────────────────────
  const domainDetailsMap = computeDomainDetailsMap(chart, timeline, parallelTimeline, backtestObj, allInferenceEvents, computedReportGates, curY, baziScoring, gender === '女' ? 'female' : 'male');

  // ── 10. 辅助报告 ───────────────────────────────────────────────
  const detailedReading = compileDetailedReading(chart, timeline, natalEvidence, annualEvidence, backtestObj, computedReportGates, gender === '女' ? 'female' : 'male');
  const rectificationReport = (!runRectification || config.isRectifiedRebuild)
    ? { candidates: [], bestTimeOffset: 0, bestMansionSystem: config.mansionSystem, bestSiyuAlgorithm: config.siyuAlgorithm, isConclusive: false, verdictReason: "已应用黄金参量重算，跳过二次格点校正。", advice: "", originalScore: backtestObj.overallExplanationAccuracy || 0, bestScore: backtestObj.overallExplanationAccuracy || 0, originalMansionSystem: config.mansionSystem, originalSiyuAlgorithm: config.siyuAlgorithm }
    : runBirthTimeRectification(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus, normalizedKnownEvents, formattedReality);
  const pendingRectification = runRectification && !config.isRectifiedRebuild && rectificationReport.isConclusive && (rectificationReport.bestTimeOffset !== 0 || rectificationReport.bestMansionSystem !== config.mansionSystem || rectificationReport.bestSiyuAlgorithm !== config.siyuAlgorithm);
  const periodReading = compileFullPeriodReading(chart, timeline, bYear, formattedReality, config, calculateAnnualTransitChart, normalizedKnownEvents);
  /**
   * B4586 —— 七政限运神煞摘要：实测 **70ms**（12 个大限 / 6 个有注记 / 9 条注记），
   * 失败只丢这一块（`try/catch`），不影响主报告。
   */
  let qizhengXianShensha: import('./qizheng/qizheng_xianlun_report').XianlunSummary | null = null;
  /** B4632：七政近 10 年流年（实测 49ms；失败不阻断） */
  let qizhengRecentYears: import('./qizheng/qizheng_xianlun_report').RecentYearRow[] | null = null;
  try {
    qizhengXianShensha = buildXianlunSummary(chart);
    qizhengRecentYears = buildRecentYears(chart, new Date().getFullYear(), 10);
  } catch (err) {
    logger.warn('processor', '七政限运神煞摘要失败（不阻断）：', err);
  }
  const synthesisScore = calculateSynthesisScore({ qizheng: rawFinal, bazi: baziScoring?.score, ziwei: ziweiChart?.score, huangji: huangjiResult?.score, tieban: tiebanResult?.score, shaozi: shaoziResult?.score });

  let patternReport: ReturnType<typeof generatePatternReport> | undefined;
  try { patternReport = generatePatternReport({ astrometricData: chart, activePatterns: purifiedPatterns, guolaoPatterns: chart.guolaoPatterns, ziweiChart, baziScoring }); } catch (err) { logger.warn("processor", "综合格局报告引擎调用失败，已跳过：", err); }

  let limitTiyong: ReturnType<typeof calculateAllLimitTiyong> | undefined;
  try { limitTiyong = calculateAllLimitTiyong(chart, timeline); } catch (err) { logger.warn("processor", "限运体用分析引擎调用失败，已跳过：", err); }

  let lifecycleReport: ReturnType<typeof calculateLifecycle> | undefined;
  /**
   * B5291 —— **大定数必须传进 lifecycle**。
   * `calculateLifecycle` 内部读 `report.dadingResult?.flow` 生成逐年 `dadingScore/dadingLevel`；
   * 但这里此前只传了 astrometric/ziwei/tieban/shaozi/huangji/baziScoring ⇒
   * `dadingScoreByYear` 恒空 ⇒ 101 年 `dadingScore` 全 undefined ⇒
   * `buildFullCrossValidation` 里 6 个「×大定」对永远「待数据（0 年）」，
   * 且大定在交叉验证/综合评分里的参与度实际为 0（引擎有代码、没人喂数据）。
   */
  try {
    lifecycleReport = calculateLifecycle(
      { year: birthDate.getFullYear(), month: birthDate.getMonth() + 1, day: birthDate.getDate(), hour: birthDate.getHours() },
      { astrometricData: chart, ziweiChart, tiebanResult, shaoziResult, huangjiResult, baziScoring, dadingResult },
      100,
    );
  } catch (err) { logger.warn("processor", "百年大运流年批算引擎调用失败，已跳过：", err); }

  let crossSystemReport: ReturnType<typeof generateCrossSystemReport> | undefined;
  try { crossSystemReport = generateCrossSystemReport({ astrometricData: chart, baziScoring, ziweiChart, tiebanResult, shaoziResult }, baziChart, baziScoring, ziweiChart, tiebanResult, shaoziResult, gender); } catch (err) { logger.warn("processor", "跨系统交叉验证引擎调用失败，已跳过：", err); }


  /**
   * B4475 —— **旁证层**：把"本来就有域级原生结论"的两系（大定九域 / 奇门用神）挂到 `domains[*].secondaryEvidence`。
   * 明确 `scoring:'not-scored'`：不改一致性矩阵、不改 overallAgreement、不参与评分（补论证 ≠ 改分）。
   * 六爻/皇极当前**不接入**，原因登记在 `secondary_evidence.ts` 的 `SECONDARY_UNSUPPORTED`（没有域级原生口径，硬映射就是编造）。
   */
  try {
    const domains = (crossSystemReport as unknown as { domains?: Array<Record<string, unknown> & { domain?: string }> })?.domains;
    if (Array.isArray(domains)) {
      for (const d of domains) {
        const name = String(d?.domain ?? '');
        if (!name) continue;
        const ev = secondaryEvidenceFor(name, { dading: dadingResult, qimen: qimenResult });
        if (ev.length) d.secondaryEvidence = ev;
        /**
         * B4477 —— 域级**引文锚**：只搬运域内已命中的条文（铁板加则/邵子三命），带条文 ID 供核对；
         * 该盘无条文 ⇒ 空数组（不许用无 ID 的假锚）。
         */
        const refs = buildDomainEvidenceRefs(d as never);
        if (refs.length) d.evidenceRefs = refs;
        /**
         * B4480 —— **旁证进"论证"但不进"评分"**：给出一致性标签（只降不升），
         * `advisory:true` 明确它只是提示；五系原值仍保留在 `fiveSystem` 里可对照。
         */
        const five = String((d as { agreement?: string })?.agreement ?? '') as never;
        d.advisoryConsensus = combineAdvisoryConsensus(five, ev.map((e) => e.level));
      }
    }

  } catch (err) {
    logger.warn("processor", "旁证层（大定九域/奇门用神）挂载失败，已跳过：", err);
  }
  // ── 11. 组装最终报告 ───────────────────────────────────────────
  const securityDisclaimer = "【温馨提示】本报告由传统命理术数数值模型（子平八字、紫微斗数、七政四余、铁板、邵子、风水堪舆等）推演生成，仅供学术研究与民俗文化参考，不构成科学诊断，不替代医学、法律、财务等专业意见，请理性看待。";
  const report: FullXMSYReport = {
    ...basePreliminary, timeline, astrometricData: chart, parallelTimeline,
    /** B4586：七政限运神煞摘要（失败不阻断；面板之外的第二/三面） */
    ...(qizhengXianShensha ? { qizhengXianShensha } : {}),
    ...(qizhengRecentYears ? { qizhengRecentYears } : {}),
    /**
     * B5342 —— `meta.systemVersion` 以前直接存**入参 config**（常是 `{}`），
     * 于是顶栏显示「宿表: undefined · 四余: undefined」、完整性页「未标注」。
     * 存**生效配置**（入参覆盖默认），与 server 端 `defaultConfig` 同口径。
     */
    meta: {
      systemVersion: Object.assign(
        { sourceEdition: 'XMSY_V1_GUJI', siyuAlgorithm: 'GEOCENTRIC_CORRECTED', mansionSystem: 'CLASSICAL_LIMIT', dayNightPrecision: true } as SystemVersionConfig,
        config,
      ),
      generatedTime: new Date().toISOString(), securityDisclaimer, sourceEditionText: "《星命易学》四库本公开文本",
    },
    inputData: { birthDateTime: dateTimeStr, longitude, latitude },
    natalEvidence, annualEvidence, sensitivity, stability,
    activePatterns: purifiedPatterns, domainReports, auditTrace, conflictAuditLogs: auditLogs,
    rawScoreSummary: { baseScore, totalDelta, finalScore: rawFinal },
    monthlyTriggers: monthlyTriggersMap, eventInference: allInferenceEvents,
    synthesisJudgement: synthesisJudObj, cannotConclude: cannotConcludeObj,
    siyuAlgsComparison, diagnosis: computedDiagnosis, reportGates: computedReportGates,
    domainDetailsMap, detailedReading, periodReading, rectificationReport,
    reality: formattedReality, // B216：现实条件透出，供聚合层婚域方向调制
    ziweiChart, ziweiDayunReports, tiebanResult, shaoziResult, huangjiResult, dadingResult, dadingError,
    huangjiBaziIntegration, baziScoring, synthesisScore, lifecycleReport,
    conjunctions: chart.conjunctions, guolaoPatterns: chart.guolaoPatterns, starPowers: chart.starPowers,
    limitTiyong, patternReport, crossSystemReport, baziChart,
    comprehensiveBaziReport, ziweiPatterns, ziweiJiazhao, ziweiZihua,
    ziweiPalaceFlying, ziweiFlyingStar, numingResult, hourSensitivity,
    palaceTransforms, taiweiReadings, multiLevelFlyingStar,
    ziweiTransit: ziweiTransitResult, ziweiXiaoxian: ziweiXiaoxianResult,
    ziweiXiantianHoutian: ziweiXiantianHoutianResult, ziweiGusuiReadings: ziweiGusuiReadingsResult,
    ziweiSanqiNotes, ziweiCareerNotes, ziweiGukeZaboNotes, ziweiXiaoshiNotes, ziweiBaiziNotes, ziweiNvmingGusui, ziweiNanmingJue, // B2459 贯通+B2648 女命骨髓赋+B2672 男命天府诀+B2999 孤克杂断
  };
  /**
   * B3998 — **模块跳过必须可观测**。
   *
   * 由来：`solarToLunarAccurate` 有 1857-01-26 ~ 2100 的表范围，越界会抛 RangeError；
   * 而紫微/邵子/六爻的 runner 只 `logger.warn` 就跳过 ⇒ 报告里只表现为“板块缺失”，
   * 用户与排查者都看不出原因（B3557「数据没丢必须包含用户看得见」同族）。
   * 现在把各模块的跳过原因汇总成 `moduleSkips`，随报告返回。
   */
  const liuyaoChartComputed = computeLiuyaoChart(birthDate);
  /**
   * B4486 —— **六爻/皇极只作"时序旁证"**（`scope:'temporal-only'`、`scoring:'not-scored'`），
   * **不挂到任何领域**：两系没有域级原生口径（见 `docs/六爻皇极域级口径方案_20261116.md`），硬映射=编造。
   */
  if (crossSystemReport) {
    const temporal = buildTemporalEvidence({
      liuyao: liuyaoChartComputed as unknown as Parameters<typeof buildTemporalEvidence>[0]['liuyao'],
      huangjiBazi: huangjiBaziIntegration as unknown as Parameters<typeof buildTemporalEvidence>[0]['huangjiBazi'],
    });
    if (temporal.length) {
      (crossSystemReport as unknown as { temporalEvidence?: unknown }).temporalEvidence = temporal;
    }
  }
  /**
   * B4226 — 每条 skip 都带上 `cause`（`table-gap` 确定性 / `engine-error` 瞬时）。
   * 服务端据此决定**要不要把这份报告写进缓存**：瞬时失败不许被永久固化。
   */
  const moduleSkips: { module: string; reason: string; cause: 'table-gap' | 'engine-error' }[] = [];
  if (ziweiR.ziweiSkippedReason) moduleSkips.push({ module: '紫微斗数', reason: ziweiR.ziweiSkippedReason, cause: classifySkipCause(ziweiR.ziweiSkippedReason) });
  if ((shaoziR as { shaoziSkippedReason?: string }).shaoziSkippedReason) {
    {
      const why = (shaoziR as { shaoziSkippedReason?: string }).shaoziSkippedReason!;
      moduleSkips.push({ module: '邵子神数', reason: why, cause: classifySkipCause(why) });
    }
  }
  if (!liuyaoChartComputed && LAST_LIUYAO_SKIP) moduleSkips.push({ module: '六爻', reason: LAST_LIUYAO_SKIP, cause: classifySkipCause(LAST_LIUYAO_SKIP) });
  if (moduleSkips.length) Object.assign(report, { moduleSkips });

  // M5 模块集成结果（动态属性，不修改 types.ts）
  Object.assign(report, {
    femaleDestinyResult, baziAnnualReadings, liuqinDeepResult,
    liuqinShenfengResult, shangguanShilunResult, shenruoResult, jinbuhuanResult, jiechiResult, luoyiResult, bingyuanResult, juan6JibingResult, juan6XiongdiResult, daijiResult, xingqiResult, piaodangResult, wuyinResult, nvmingResult, yuejianResult, sigongResult, yaquanNvResult, yaquanNanResult, jiangmingResult, siyanResult, jinshenResult, siyan2Result, siyan3Result, congshaResult, wuyanResult, shishangResult, xijiPianResult, guiluResult, gufaFumingResult, gufaFemaleResult, dayunFullReport,
    ziweiRelatives: ziweiRelativesResult,
    fengshuiResult,
    qimenResult,
    // P2-3：奇门/六爻接入主流程（出生时刻盘；失败静默，不影响主报告）
    qimenChart: qimenResult?.chart,
    liuyaoChart: liuyaoChartComputed,
  });
  if (pendingRectification) report._pendingRectification = true;
  return report;
}

// ═══════════════════════════════════════════════════════════════════
//  评分 & 领域报告计算
// ═══════════════════════════════════════════════════════════════════

/**
 * P2-3 六爻接入主流程：以出生时刻时间起卦（question 留空）。
 * 失败静默返回 undefined（不影响主报告）；毫秒级计算，无缓存依赖。
 */
function computeLiuyaoChart(birthDate: Date): LiuyaoChart | undefined {
  try {
    return castByTime(birthDate);
  } catch (err) {
    // B3998：原因落到模块级变量，由 _compileFullReportOnce 汇总进 moduleSkips
    LAST_LIUYAO_SKIP = String((err as Error)?.message ?? err).slice(0, 200);
    logger.warn('processor', '六爻时间起卦失败，已跳过：', err);
    return undefined;
  }
}

/** B3998：最近一次六爻起卦失败原因（同一次编译内消费） */
let LAST_LIUYAO_SKIP: string | null = null;

function computeScoringAndDomains(purifiedPatterns: PatternMatch[]) {
  const baseScore = 60;
  let totalDelta = 0;
  const auditTrace: AuditTraceNode[] = [];
  const domains: Record<string, { totalScore: number; count: number; quotes: string[]; traceNodes: AuditTraceNode[] }> = {};
  for (const d of ["事业","财运","学业","健康","夫妻","福德","父母","子女","兄弟","田宅","迁移","综合"]) domains[d] = { totalScore: 60, count: 0, quotes: [], traceNodes: [] };

  for (const p of purifiedPatterns) {
    const rawDef = ALL_SCORABLE_RULES.find(r => r.ruleId === p.ruleId);
    if (!rawDef?.canScore || !SCORABLE_VERIFICATIONS.has(rawDef.sourceVerification)) continue;
    const node: AuditTraceNode = { ruleId: p.ruleId, sourceChapter: rawDef.chapter, sourceExcerpt: rawDef.originalText, computedFacts: p.evidence, scoreDelta: p.scoreDelta, confidence: p.confidence, domain: rawDef.effectSchema.aspect ?? "综合" };
    auditTrace.push(node);
    const dm = domains[rawDef.effectSchema.aspect ?? "综合"] || domains["综合"];
    dm.totalScore += p.scoreDelta; dm.count++; dm.quotes.push(`《星命易学·${rawDef.chapter}》: "${rawDef.originalText}"`); dm.traceNodes.push(node); totalDelta += p.scoreDelta;
  }

  const domainReports: Record<string, DomainAnalysis> = {};
  for (const [domKey, domVal] of Object.entries(domains)) {
    const finalDomScore = Math.max(10, Math.min(100, domVal.totalScore));
    let level: DomainAnalysis["level"] = "平";
    if (domVal.traceNodes.length === 0) level = "证据不足";
    else { if (finalDomScore >= 80) level = "大吉"; else if (finalDomScore >= 70) level = "小吉"; else if (finalDomScore >= 50) level = "平"; else if (finalDomScore >= 40) level = "初凶后吉"; else if (finalDomScore >= 30) level = "凶"; else level = "大凶"; if (domKey === "健康" && finalDomScore < 45) level = "带疾"; }
    /**
     * B4488 —— 现代解读改为**随评级变化**（旧实现是固定话术：低分/大凶也在说"宽裕/卓越/高度契合"）。
     * 领域模板、语气与"证据不足"统一文案见 `src/engine/domain_interpretation.ts`（纯函数、可单测）。
     */
    const modernExplanation = modernInterpretationFor(domKey, level, finalDomScore);
    // B4496：**无证据 ⇒ 不给分**（此前 `Math.max(10, min(100, 60))` 让"证据不足"域显示 60 分，读者会当结论）
    const hasEvidence = domVal.traceNodes.length > 0;
    domainReports[domKey] = { score: hasEvidence ? finalDomScore : null, level, classicQuotes: Array.from(new Set(domVal.quotes)), modernInterpretation: modernExplanation, evidenceChain: domVal.traceNodes };
  }
  return { baseScore, totalDelta, auditTrace, domainReports };
}

// ═══════════════════════════════════════════════════════════════════
//  宫位详细分析（十二宫 × 星命断语）
// ═══════════════════════════════════════════════════════════════════

function computeDomainDetailsMap(
  chart: AstroChart, timeline: any[], parallelTimeline: any[],
  backtestObj: any, allInferenceEvents: EventInferenceResult[],
  computedReportGates: any, curY: number, baziScoring?: any, gender?: 'male' | 'female',
): Record<string, DomainDetail> {
  const domainDetailsMap: Record<string, DomainDetail> = {};
  const houses12 = ["命宫","财帛","兄弟","田宅","男女","奴仆","夫妻","疾厄","迁移","官禄","福德","相貌"];
  const domainClassicalTexts: Record<string, string> = { "命宫":"命宫为一身之本、神气之所聚，宜生扶明净，主生平有贵气扶持，万事亨通。","财帛":"财帛宫主生平资财与禄运，宜财星生旺、禄勋飞临，忌比劫分夺与大耗虚耗。","兄弟":"兄弟宫主手足同辈，比劫同气，最忌羊刃三刑落宫，主同辈争执或刑克牵绊。","田宅":"田宅宫主不动产家基，宜土金相生、宫度安稳，若逢大冲大穿，防家宅动荡变迁。","男女":"男女宫主子嗣孕育，食伤吐秀为佳，印星夺食防损，宜恩用相扶、神煞气顺。","奴仆":"奴仆宫主下属、外缘与交游，宜平和安稳，不宜难星克害，防受累生非。","夫妻":"夫妻宫主婚恋情感与配偶，宜恩用生扶、星格清纯，若逢孤辰寡宿或难曜克犯，防感情风波。","疾厄":"疾厄宫主病伤健康，最忌煞曜飞临，宜宫星清吉、长生健旺，防暗疾缠绵。","迁移":"迁移宫主变动行旅，地支逢冲、马星飞临主出外飞腾，若逢难星克限，出行防阻。","官禄":"官禄宫主功名仕途，宜官印相生、星曜庙旺，忌伤官见官与难星当途克害。","福德":"福德宫主精神享用与福分，宜吉曜照临，主晚景安泰、心性宽宏。","相貌":"相貌宫代表上司、尊长与父母相貌，宜印星生扶，防相克克损阻滞。" };
  const palaceToEventTypes: Record<string, string[]> = { "命宫":["LEGAL_CONFLICT"],"财帛":["WEALTH_GAIN","WEALTH_LOSS"],"兄弟":["SIBLING_EVENT"],"田宅":["PROPERTY_EVENT"],"男女":["PREGNANCY_SIGNAL","PREGNANCY_STABILITY","PREGNANCY_LOSS","BIOCHEMICAL_PREGNANCY","BIRTH_SIGNAL","CHILD_RISK"],"奴仆":[],"夫妻":["MARRIAGE_FORMATION","MARRIAGE_CONFLICT"],"疾厄":["HEALTH_EVENT"],"迁移":["MIGRATION_EVENT"],"官禄":["CAREER_RISE","CAREER_BLOCK","EXAM_CERTIFICATION","REPUTATION_EVENT"],"福德":[],"相貌":["PARENT_EVENT"] };

  for (const h of houses12) {
    const palaceDetails = chart.palaces[h] || { rulerStar: "未知", startLongitude: 0, endLongitude: 0, branchPalace: "子", index: 0 };
    const rStar = palaceDetails.rulerStar;
    const rStarBrightness = chart.stars[rStar]?.brightness || "平";
    const malStars = ["计都","月孛","火星","罗睺"].filter(s => chart.stars[s]?.derivedHouse === h);
    const benStars = ["太阳","太阴","木星","金星","水星","紫气"].filter(s => chart.stars[s]?.derivedHouse === h);
    const isSimulated = timeline.some(t => t.timelineType === "SIMULATED_PLACEHOLDER" || t.usableForHighConfidencePrediction === false);
    let palaceDeity = "无", palaceChangsheng = "平";
    const dayGan = chart.bazi?.day?.gan;
    const branchZhi = palaceDetails.branchPalace || BRANCHES[palaceDetails.index] || "子";
    if (dayGan && branchZhi) { palaceDeity = getTenGod(dayGan, branchZhi); palaceChangsheng = getTwelveChangsheng(dayGan, branchZhi); }
    let palaceShenshaList: string[] = [];
    if (chart.bazi && branchZhi) palaceShenshaList = calculatePalaceShensha(branchZhi, chart.bazi.year.zhi, chart.bazi.day.zhi, chart.bazi.day.gan, chart.bazi.year.gan, chart.bazi.month.zhi, chart.bazi.hour.zhi || "子", gender);
    const eycn = chart.ennYongChouNan;
    let eycnRole = "平星";
    if (eycn && rStar) { if (eycn.tiStar === rStar) eycnRole = "度主(体星)"; else if (eycn.enStars.includes(rStar)) eycnRole = "恩星(吉)"; else if (eycn.yongStars.includes(rStar)) eycnRole = "用星(吉)"; else if (eycn.chouStars.includes(rStar)) eycnRole = "仇星(泄克)"; else if (eycn.nanStars.includes(rStar)) eycnRole = "难星(克伐)"; }
    const rStarPos = chart.stars[rStar];
    const derivedHouse = rStarPos?.derivedHouse || "本宫";
    const seasonalStr = chart.seasonalStrength?.[rStar] || "平";
    let judgement = `【星垣体盘局格】本命事项宫【${h}】落入地支【${branchZhi}】之垣，此地由主曜【${rStar}】守护。`;
    judgement += ` 守护星在命局中扮演【${eycnRole}】角色，时值四时【${seasonalStr}】气，亮度处于【${rStarBrightness === "明" ? "庙旺" : rStarBrightness === "暗" ? "陷落" : "平和"}】之地。`;
    judgement += ` 宫垣地支在八字中对应日主的【${palaceDeity}】，生命气场处于长生十二神之【${palaceChangsheng}】地。`;
    if (palaceShenshaList.length > 0) judgement += ` 宫内汇聚本命神煞：${palaceShenshaList.slice(0, 3).join("、")}。`;
    if (derivedHouse !== "本宫" && derivedHouse !== h) judgement += ` 星主飞宫：本宫主星飞临原局【${derivedHouse}】宫，产生交感联络。`;
    if (benStars.length > 0) judgement += ` 得吉曜星曜 [${benStars.join("、")}] 照临入宫，气场更添生旺。`;
    if (malStars.length > 0) judgement += ` 见煞星余奴 [${malStars.join("、")}] 飞入本垣，气场难免驳杂，防有口舌或滞碍。`;
    const yunuMatches = chart.yunuRelations?.filter((y: string) => y.includes(rStar)) || [];
    if (yunuMatches.length > 0) judgement += ` 余奴犯主关系：${yunuMatches.join("；")}。`;
    if (domainClassicalTexts[h]) judgement += ` 经典断诀云："${domainClassicalTexts[h]}"`;
    const targetTypes = palaceToEventTypes[h] || [];
    domainDetailsMap[h] = {
      domain: h,
      baseCondition: `本命${h}处于主星 [${palaceDetails.rulerStar}] 守护垣局，守护星亮度亮级为 [${rStarBrightness}]。宿度跨经黄道 [${palaceDetails.startLongitude.toFixed(1)}° - ${palaceDetails.endLongitude.toFixed(1)}°]。`,
      keyStars: [palaceDetails.rulerStar], maleficFactors: malStars, beneficFactors: benStars,
      limitStatus: isSimulated ? { usable: false, reason: "当前为模拟/实验阶段宫位，不作为大限断事依据。" } : { usable: true },
      limitTriggers: isSimulated ? [] : timeline.filter(t => t.palaceName === h).map(t => `${t.startAge}-${t.endAge}岁行大限：${t.description}`),
      annualTriggers: computedReportGates.canShowAnnualEvents ? allInferenceEvents.filter(ev => ev.year >= curY - 10 && ev.year <= curY + 10 && targetTypes.includes(ev.eventType)).map(ev => { const bases = [...(ev.natalBasis || []), ...(ev.limitBasis || []), ...(ev.annualBasis || [])].filter(b => b && !b.includes("已引动") && !b.includes("未通过")).slice(0, 2).join("；"); return `${ev.year}年：${ev.title} (${ev.tier === "key" ? "关键" : "引动"})${bases ? ` 依据：${bases}` : ""}`; }) : [],
      historicalEventFit: backtestObj.backtestResults?.filter((b: any) => targetTypes.includes(b.eventType)).map((b: any) => `${b.year}年事件：[${b.description}]，命理因果级别：[${b.explainedRank}]`) || [],
      judgement, confidence: rStarBrightness === "明" ? 0.85 : 0.65
    };
  }
  return domainDetailsMap;
}
