/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数引擎 — 统一导出入口
 */

// 引擎核心
export {
  calculateShaozi,
  kaoKeShaozi,
  calculateFactSum,
  calculateTianshuDishu,
  calculateXiantianMingGua,
  calculateHoutianMingGua,
  calculateTianmingShu,
  calculateDimingShu,
  calculateRenmingShu,
  calculateYuanHuiYunShi,
  calculateShaoziBase,
  getShaoziGuaShu,
  getGanNumber,
  getZhiNumber,
  getKeIndex,
  getMinuteBase,
  type ShaoziBirthData,
  type ShaoziClauseMatch,
  type ShaoziResult,
  type ShaoziYearlyResult,
  type ShaoziKaoKeResult,
  type KaoKeCandidate,
  type TianshuDishuResult,
  type XiantianMingGua,
  type HoutianMingGua,
  type SanMingShuResult,
} from "./shaozi_engine.ts";

// 条文库（统一索引）
export {
  preloadShaoziClauses,
  getAllShaoziClauses,
  getShaoziClauseMap,
  getShaoziClauseCount,
  getShaoziClauseByCategory,
  getShaoziClauseBySubcategory,
  getShaoziClauseByHexagram,
  SHAOZI_ID_RANGES,
  LIUQIN_ID_RANGES,
  HOUTIAN_ID_RANGES,
  SHILEI_ID_RANGES,
  getClauseById,
  findNearestClause,
  getClausesByCategory,
  getClausesBySubcategory,
  getClausesByHexagram,
  searchClauses,
  getDeterministicClauseInRange,
  type ShaoziClause,
  type ShaoziClauseCategory,
  type ShaoziSourceVerification,
} from "./shaozi_clause_index.ts";

// 96气数表
export {
  QISHU_TABLE,
  getQishuValue,
  getQishuByIndex,
  getQishuByGroupPosition,
  getAllSoundChars,
  isValidSoundChar,
  verifyKnownSamples as verifyQishuSamples,
  type QishuEntry,
} from "./shaozi_qishu_table.ts";

// 声音表
export {
  getSoundChar,
  getSoundIndex,
  getSoundEntry,
  getHourIndex,
  generateFullSoundTable,
  verifyKnownSample as verifySoundSample,
  getCoverageReport,
  type SoundEntry,
} from "./shaozi_sound_table.ts";

// 混天四推（财运/职业两维，输入为后天命卦）
export {
  shaoziHuntian,
  shaoziGongWx,
  type ShaoziHuntianInput,
  type ShaoziHuntianResult,
  SHAOZI_WX_KE,
} from "./shaozi_huntian.ts";

// 混天二期收口：流年（36·死位）/ 寿元全段扫描（交付包大定数排盘.html 权威语义）
export {
  shaoziShoumingScan,
  shaoziLiunianScan,
  SHAOZI_QIYUN_DEFAULT,
  type ShaoziHuntianScanInput,
  type ShaoziShoumingRow,
  type ShaoziShoumingScanResult,
  type ShaoziLiunianRow,
  type ShaoziLiunianScanResult,
} from "./shaozi_shouming.ts";

// 元会运世完整周期
export {
  calculateYuanHuiYunShiFull,
  calculateFullCycle,
  calculateDaxianPeriods,
  calculateYearGuaSequence,
  type YuanHuiYunShiResult,
  type YuanHuiYunShiLevel,
  type DaxianPeriod,
  type YearGuaEntry,
} from "./shaozi_yuanhuiyunshi.ts";

// 六亲反推时辰（时辰校正）
export {
  reverseShaoziHour,
  type HourReverseCandidate,
  type ShaoziHourReverseResult,
} from "./shaozi_hour_reverse.ts";
