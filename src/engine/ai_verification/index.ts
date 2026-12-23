/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI验证与交叉检查引擎 — 统一导出入口
 *
 * 模块组成：
 *   1. verification_engine   — 主验证引擎（内部自洽检查 + 置信度计算 + 诊断路径）
 *   2. cross_validation       — 交叉验证规则集（八字/紫微/铁板/邵子/皇极 互验）
 *   3. ai_verification_prompt — Gemini验证Prompt模板
 *   4. time_rectification     — 时辰反推器（12时辰逐时排盘 + 事件/六亲匹配）
 *
 * 使用方式：
 *   import { runVerification, rectifyBirthTime, buildVerificationPrompt } from "./ai_verification/index.ts";
 */

// ── 主验证引擎 ──────────────────────────────────────────────
export {
  runVerification,
  runDiagnosis,
} from "./verification_engine.ts";

export type {
  LifeEvent,
  KinshipInfo,
  VerificationRequest,
  VerificationResult,
  CrossCheckResult,
  ConflictItem,
  TimeRectificationSuggestion,
  DiagnosisStep,
} from "./verification_engine.ts";

// ── 交叉验证规则 ────────────────────────────────────────────
export {
  CROSS_VALIDATION_RULES,
  validateKinshipConsistency,
  calculateOverallConfidence,
} from "./cross_validation.ts";

export type {
  CrossValidationRule,
  OverallConfidenceResult,
} from "./cross_validation.ts";

// ── AI验证Prompt模板 ────────────────────────────────────────
export {
  buildVerificationPrompt,
  buildDiagnosisPrompt,
  buildRectificationPrompt,
} from "./ai_verification_prompt.ts";

// ── 时辰反推器 ──────────────────────────────────────────────
export {
  rectifyBirthTime,
  multiSystemTimeRectification,
} from "./time_rectification.ts";

export type {
  RectificationInput,
  HourCandidate,
  EventMatch,
  KinshipMatch,
  MultiSystemHourScore,
  MultiSystemRectificationResult,
} from "./time_rectification.ts";
