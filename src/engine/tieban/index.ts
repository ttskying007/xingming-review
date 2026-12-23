/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数模块统一导出 (Tieban Module Index)
 */

// ── 引擎导出 ──────────────────────────────────────────────────
export {
  calculateTieban,
  calculateTiebanWithKinship,
  fromBaziChart,
  getTaixuanNumber,
  getDomainIdRange,
  getClausesByDomain,
  kaoKeMethod1,
  kaoKeMethod2,
  baguaJiazeMethod,
  verifyTaixuanConsistency,
} from "./tieban_engine.ts";

export type {
  TiebanBirthData,
  TiebanResult,
  TiebanClauseMatch,
  TiebanYearlyResult,
  KaoKeResult,
  BaguaJiazeResult,
  KnownKinship,
  TaixuanConsistencyCheck,
} from "./tieban_engine.ts";

// ── 条文库导出 ────────────────────────────────────────────────
export {
  preloadTiebanClauses,
  getAllTiebanClauses,
  getTiebanClauseMap,
  getTiebanClauseCount,
  getClauseById,
  searchClauses,
  getClausesByIdRange,
  getClausesByHexagram,
  getDomainStats,
} from "./tieban_clause_index.ts";

export type {
  TiebanClause,
  TiebanDomain,
  SourceVerification,
} from "./tieban_clause_index.ts";

// ── 真实条文导出 ───────────────────────────────────────────────
export {
  loadFullClauses,
  getFullIdRange,
  getFullClauseById,
} from "./tieban_clauses_full.ts";

// ── 六亲精细化引擎导出 ────────────────────────────────────────
export {
  analyzeKinship,
} from "./tieban_kinship_engine.ts";

export type {
  KinshipAnalysis,
  KinProfile,
  KinZodiacInference,
  KeFenDetail,
} from "./tieban_kinship_engine.ts";
