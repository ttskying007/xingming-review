/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数引擎统一导出入口
 */

// ---- 星曜数据表 ----
export {
  SIHUA_TABLE,
  MAIN_STARS,
  MAIN_STAR_NAMES,
  ZIWEI_TABLE,
  ZIWEI_SYSTEM_OFFSETS,
  TIANFU_SYSTEM_OFFSETS,
  WENCHANG_TABLE,
  WENQU_TABLE,
  ZUOFU_TABLE,
  YOUBI_TABLE,
  TIANKUI_TABLE,
  TIANYUE_TABLE,
  QINGYANG_TABLE,
  TUOLUO_TABLE,
  LUCUN_TABLE,
  HUOXING_START,
  LINGXING_START,
  DIKONG_TABLE,
  DIJIE_TABLE,
  TIANMA_TABLE,
  HONGLUAN_TABLE,
  BRIGHTNESS_TABLE,
  BRIGHTNESS_LEVELS,
  BRIGHTNESS_LEVELS_7,
  BRIGHTNESS_SCORES,
  BRIGHTNESS_SCORES_7,
  AUX_STAR_SCORES,
  SHA_STAR_SCORES,
  SIHUA_SCORES,
  SIHUA_LABELS,
  TIANGAN_INDEX,
  DIZHI_INDEX,
  GAN_YINYANG,
} from "./ziwei_stars.ts";
export type { MainStarProperty, Brightness7 } from "./ziwei_stars.ts";

// ---- 模式配置 ----
export {
  ZIWEI_MODE_CONFIGS,
  getZiweiModeConfig,
  DEFAULT_ZIWEI_MODE,
} from "./ziwei_mode_config.ts";
export type { ZiweiMode, ZiweiModeConfig } from "./ziwei_mode_config.ts";

// ---- 宫位配置 ----
export {
  PALACE_NAMES,
  PALACE_INDEX,
  WUXING_JU_TABLE,
  JU_WUXING_NAME,
  SANFANG,
  DUIGONG,
  getSanFangSiZheng,
  getSanFang,
  getDuiGong,
  DIZHI_PROPERTIES,
  WUHU_DUN_START,
  SHICHEN_NAMES,
} from "./ziwei_palace_config.ts";
export type { DizhiProperty } from "./ziwei_palace_config.ts";

// ---- 主排盘引擎 ----
export {
  calculateZiweiChart,
  getBrightness,
  getPalaceByName,
  getPalaceByDizhi,
  getStarsInSanFangSiZheng,
  getWuxingJuName,
  getShenGongName,
  getDaxianDescription,
  getAllStarPositions,
  validateChart,
  LEAP_MONTH_STRATEGIES,
} from "./ziwei_engine.ts";
export type {
  ZiweiBirthData, ZiweiPalace, ZiweiChart, LeapMonthConfig,
} from "./ziwei_engine.ts";

// ---- 评分引擎 ----
export {
  calculatePalaceScore,
  calculatePalaceScoreBreakdown,
  calculateOverallScore,
  calculateOverallScoreBreakdown,
  getScoreLevel,
  calculateChartWithScore,
  calculateXiaoxianScore,
} from "./ziwei_scoring.ts";
export type { PalaceScoreBreakdown, ChartScoreBreakdown } from "./ziwei_scoring.ts";

// ---- 飞星四化系统 ----
export {
  getPalaceGan,
  getSihuaFromGan,
  calcNatalFlyingStar,
  calcDaxianFlyingStar,
  calcLiunianFlyingStar,
  calcLiuyueFlyingStar,
  detectInteractions,
  calcMultiLevelFlyingStar,
  getPalaceHuaInfluence,
} from "./ziwei_flying_star.ts";
export type {
  SihuaType,
  FlyingStarLayer,
  StarInteraction,
  MultiLevelFlyingStar,
  PalaceHuaInfluence,
} from "./ziwei_flying_star.ts";

// ---- 流运推算系统 ----
export {
  getLiuyueGan,
  calcLiunianMingGong,
  calcLiuyueMingGong,
  calcLiuriMingGong,
  calcLiushiMingGong,
  calcTripleOverlay,
  getDaxianIndexByAge,
  calcTransit,
  getTransitPalaceStars,
  getTransitPalaceGan,
} from "./ziwei_transit.ts";
export type {
  TransitParams,
  TransitLayer,
  TripleOverlay,
  TransitResult,
} from "./ziwei_transit.ts";

// ---- 格局判定系统 ----
export {
  ZIWEI_PATTERNS,
  detectPatterns,
  detectPatternsByLevel,
  getPatternSummary,
} from "./ziwei_patterns.ts";
export type {
  PatternLevel,
  PatternConditionType,
  PatternCondition,
  ZiweiPattern,
  DetectedPattern,
  PatternRescue,
  PatternRescueResult,
} from "./ziwei_patterns.ts";

// ---- 增强大限报告（流年详批/格局/宫位星变） ----
export { generateEnhancedDayunReports } from "./ziwei_dayun_enhanced.ts";

// ---- 大限详批报告 ----
export {
  generateZiweiDayunReports,
} from "./ziwei_dayun_report.ts";
export type {
  ZiweiDayunReport,
  DayunSihua,
  NatalInteraction,
  YearlyOverviewEntry,
  DayunDomains,
} from "./ziwei_dayun_report.ts";

// ---- 星曜组合效应库 ----
export {
  STAR_COMBINATIONS,
  SIHUA_COMBINATIONS,
  SHA_COMBINATIONS,
  SANFANG_LINK_RULES,
  findStarCombination,
  findSihuaCombination,
  findShaCombination,
  analyzeCombinations,
  analyzePalaceCombinations,
} from "./ziwei_combinations.ts";
export type {
  CombinationEffect,
  StarCombination,
  SihuaCombination,
  ShaCombination,
  SanFangLinkRule,
  CombinationResult,
} from "./ziwei_combinations.ts";

// ---- 十二宫详批文本库 ----
export {
  STAR_READINGS,
  EMPTY_PALACE_READINGS,
  PALACE_DOMAIN_MODIFIERS,
  FULL_BOOK_READINGS,
  findStarReading,
  getPalaceModifier,
  getPalaceReading,
  getMingGongReading,
  getShenGongReading,
  getAllPalaceReadings,
  getKeyPalaceReadings,
  getReadingSummary,
  getDomainReading,
  findFullBookReading,
  findFullBookReadingsByPalace,
  findFullBookReadingsByStar,
  getPalaceFullBookReadings,
} from "./ziwei_readings.ts";
export type {
  PalaceReading,
  StarReadingEntry,
  PalaceDomainModifier,
  FullBookReading,
} from "./ziwei_readings.ts";

// ---- 小限推算 ----
export {
  calculateXiaoxian,
  getCurrentXiaoxian,
  getXiaoxianOverview,
} from "./ziwei_xiaoxian.ts";
export type { XiaoxianResult } from "./ziwei_xiaoxian.ts";

// ---- 骨髓赋断语库 ----
export {
  getGusuiReading,
  getGusuiPalaceList,
  getAllGusuiReadings,
  validateGusuiCoverage,
} from "./ziwei_gusui_readings.ts";
export type { GusuiReading } from "./ziwei_gusui_readings.ts";

// ---- 先天/后天对比分析 ----
export {
  compareXiantianHoutian,
  getXiantianHoutianSummary,
} from "./ziwei_xiantian_houtian.ts";
export type {
  XiantianHoutianComparison,
  PalaceInfo,
} from "./ziwei_xiantian_houtian.ts";

// ---- 宫位飞化互涉分析 ----
export {
  analyzePalaceFlyings,
  getPalaceFlyingSummary,
  getKeyPalaceFlyings,
} from "./ziwei_palace_flying.ts";
export type {
  PalaceFlyingHua,
  PalaceInteraction,
} from "./ziwei_palace_flying.ts";

// ---- 飞星宫位转换法（梁派太极点转换） ----
export {
  transformPalace,
  analyzeAllTransforms,
  analyzeKeyTransforms,
  getTransformedMeaning,
  getTransformSummary,
} from "./ziwei_palace_transform.ts";
export type {
  TransformedPalace,
  PalaceTransformResult,
} from "./ziwei_palace_transform.ts";

// ---- 自化/互化/交驰详细判定 ----
export {
  detectZiHua,
  getZiHuaSummary,
  getHighSeverityZiHua,
} from "./ziwei_zihua.ts";
export type {
  ZiHuaType,
  ZiHuaResult,
} from "./ziwei_zihua.ts";

// ---- 夹照权重分析（深谷秘诀） ----
export {
  analyzeJiazhao,
  analyzeAllJiazhao,
  analyzeKeyJiazhao,
  getJiazhaoSummary,
  getJiazhaoPatternModifiers,
} from "./ziwei_jiazhao.ts";
export type {
  PalaceInfo as JiazhaoPalaceInfo,
  InfluenceEffect,
  JiazhaoAnalysis,
} from "./ziwei_jiazhao.ts";

// ---- 太微赋断语库 ----
export {
  evaluateTaiweiReadings,
  getTaiweiReadingsSummary,
  getAllTaiweiReadingsStatus,
  validateTaiweiCoverage,
} from "./ziwei_taiwei_readings.ts";
export type {
  TaiweiReading,
  TaiweiReadingResult,
} from "./ziwei_taiwei_readings.ts";

// ---- 借星安宫系统 ----
export {
  borrowStarForPalace,
  analyzeBorrowStarForChart,
  getVirtualPalace,
} from "./ziwei_borrow_star.ts";
export type {
  BorrowedStarInfo,
  BorrowStarResult,
  BorrowStarChartResult,
} from "./ziwei_borrow_star.ts";

// ---- 六亲推断模块 ----
export {
  analyzeZiweiRelatives,
} from "./ziwei_relatives.ts";
export type {
  RelativeAnalysis,
  ZiweiRelativesResult,
} from "./ziwei_relatives.ts";

// ---- 玉蟾抱朴篇断语库 ----
export {
  evaluateYuchanReadings,
  getYuchanReadingsSummary,
  getAllYuchanReadingsStatus,
  validateYuchanCoverage,
} from "./ziwei_yuchan_readings.ts";
export type {
  YuchanReading,
  YuchanReadingResult,
} from "./ziwei_yuchan_readings.ts";

// ---- 事件规则表 + 流月事件引擎（P0.4）----
export {
  ZIWEI_EVENT_RULES,
  rulesByDomain,
  getZiweiEventRule,
  evaluateTrigger as evaluateZiweiTrigger,
  evaluateRule as evaluateZiweiRule,
  getFlowYearMingGong,
  getFlowMonthMingGong,
  getFlowPalaceIndex,
  findStarPalaceInNatalChart,
  ZIHUA_NAME_LIST,
} from "./ziwei_event_rules.ts";
export type {
  ZiweiEventDomain,
  ZiHuaName,
  ZiHuaCode,
  BrightnessLevel,
  ZiweiEventTrigger,
  ZiweiEventRule,
  ZiweiEventTriggerContext,
  TriggerEval,
} from "./ziwei_event_rules.ts";

export {
  buildZiweiMonthlyEvents,
  ziweiReportToEventWindows,
} from "./ziwei_monthly_event.ts";
export type {
  ZiweiMonthlyEvent,
  ZiweiMonthResult,
  ZiweiMonthlyEventReport,
  ZiweiMonthlyEventOptions,
} from "./ziwei_monthly_event.ts";
