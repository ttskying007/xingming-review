/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世模块统一导出
 */

export { calculateHuangji, getDecadeHexagram } from './huangji_engine.ts';
export type { HuangjiResult, HuangjiYearScore, YearHexagramDerivation } from './huangji_engine.ts';

export {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  HEXAGRAM_BY_NUMBER,
  findHexagramByTrigrams,
  XIANTIAN_ORDER,
  TRIGRAM_DIRECTION,
  TRIGRAM_ELEMENT,
  TRIGRAM_NATURE,
} from './huangji_hexagrams.ts';
export type { HexagramData } from './huangji_hexagrams.ts';

// 元会运世体系
export {
  locateCosmicPosition,
  deriveWorldHexagrams,
  calculateWorldFortune,
  interactPersonalAndWorld,
  overlayDayunAndWorld,
  getWorldFortuneForYear,
  getWorldShiGuaName,
  getHuiZhengGua,
} from './huangji_cycles.ts';
export type {
  CosmicCycle,
  WorldHexagramResult,
  WorldFortuneResult,
  PersonalWorldInteraction,
  DayunWorldOverlay,
} from './huangji_cycles.ts';

// 爻辞详解库
export {
  YAO_TEXTS,
  YAO_TEXTS_BY_HEXAGRAM,
  getYaoTexts,
  getYaoText,
  getYaoTextsByName,
  getExpandedYaoTexts,
  getExpandedYaoText,
} from './huangji_yao_texts.ts';
export type { YaoText, ExpandedYaoText } from './huangji_yao_texts.ts';

// 卦辞原文+大象传
export {
  GUA_CI,
  DA_XIANG,
  getGuaCi,
  getDaXiang,
  getGuaCiReading,
  getDaxiangReading,
  getGuaCiAndDaXiang,
  getAllGuaCi,
  getAllDaXiang,
} from './huangji_guaci_daxiang.ts';
export type { GuaCiAndDaXiang } from './huangji_guaci_daxiang.ts';

// 体用关系分析
export {
  analyzeTiyong,
  analyzeFullTiyong,
  batchAnalyzeTiyong,
  getTiyongOverview,
} from './huangji_tiyong.ts';
export type { TiyongAnalysis, FullTiyongAnalysis, TiyongRelation } from './huangji_tiyong.ts';

// 月度运势（值月卦推算）
export {
  calculateMonthlyHexagrams,
  getMonthlyHexagram,
  calculateMultiYearMonthly,
} from './huangji_monthly.ts';
export type { MonthlyHexagram, YearlyHexagramCalendar } from './huangji_monthly.ts';

// 卦变体系（一爻至六爻全变）
export {
  analyzeGuaBian,
  getYaoBianInterpretation,
  verifyAllHexagramCoverage,
} from './huangji_gua_bian.ts';
export type {
  GuaBianResult,
  SingleChange,
  DoubleChange,
  MultiChange,
} from './huangji_gua_bian.ts';

// 皇极与八字结合
export {
  integrateHuangjiAndBazi,
  compareHexagramAndYongshen,
} from './huangji_bazi_integration.ts';
export type {
  HuangjiBaziIntegration,
  BaziIntegrationInput,
  ElementMatchType,
  ScoreCorrelationType,
} from './huangji_bazi_integration.ts';

// 大限卦体系（大运卦→流年卦→流月卦三级）
export {
  calculateDayunHexagramSystem,
  getDayunHexagramAtAge,
  getFullHexagramChain,
} from './huangji_dayun.ts';
export type {
  DayunHexagram,
  DayunHexagramSystem,
  DayunYearlyHexagram,
} from './huangji_dayun.ts';

// 阴阳消长模型
export {
  getYinyangCycle,
  analyzeYinyangTrend,
  getAllYinyangCycles,
  getYinyangAnalysis,
  compareYinyangCycles,
} from './huangji_yinyang.ts';
export type {
  YinyangCycle,
  YinyangTrendResult,
} from './huangji_yinyang.ts';

// 共享工具模块
export {
  deriveChangedHexagram,
  deriveMultiChangedHexagram,
  deriveNatalGua,
  getDiZhiNumber,
  getTianGanIndex,
  hourToShichenOrder,
  getYaoYinyang,
  trigramByXiantianIndex,
  SHENG,
  KE,
  TRIGRAM_LINES,
  LINES_TO_TRIGRAM,
} from './huangji_utils.ts';
export type { BirthData } from './huangji_utils.ts';

// 六亲推断模块
export {
  analyzeHuangjiLiuqin,
} from './huangji_liuqin.ts';
export type {
  HuangjiLiuqinResult,
  LiuqinItem,
  LiuqinRelation,
  BaziLiuqinInput,
} from './huangji_liuqin.ts';

// 6值月卦类型
export type {
  MonthlyHexagramFixed,
  SixMonthlyResult,
} from './huangji_monthly.ts';
export { calculateSixMonthlyHexagrams } from './huangji_monthly.ts';

// 古籍条文接线（W5.2）
export {
  extractHuangjiFeatures,
  evaluateHuangjiClassics,
} from './huangji_classic_link.ts';
export type { HuangjiClassicResult } from './huangji_classic_link.ts';

// 六亲反推时辰（时辰校正）
export {
  reverseHuangjiHour,
  type HuangjiHourCandidate,
  type HuangjiHourReverseResult,
  type HuangjiHourReverseInput,
} from './huangji_hour_reverse.ts';

