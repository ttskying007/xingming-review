/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计模块 — 统一导出入口
 *
 * 模块组成：
 *   1. audit_serializers   — 7 大体系 + 交叉 + 事件全量序列化器（空值安全）
 *   2. injection_policy    — L1/L2/L3 分级注入策略 + 审计目标解析
 *   3. audit_snapshot      — 审计快照组装器（依据注入策略选择序列化器）
 *   4. audit_prompts       — 审计系统提示词 + 目标任务指令 + 输出规范
 *   5. audit_suggestions   — 通用 + 智能推荐问题生成
 *
 * 使用方式：
 *   import { buildAuditSystemPrompt, generateAuditSuggestions } from "./ai_audit/index.ts";
 */

// ── 序列化器 ────────────────────────────────────────────────
export {
  DEFAULT_CLAUSE_CAP,
  serializeBaziFull,
  serializeZiweiFull,
  serializeQizhengFull,
  serializeTiebanFull,
  serializeShaoziFull,
  serializeHuangjiFull,
  serializeDadingFull,
  serializeCrossResults,
  serializeEventsForAudit,
  serializeFengshuiFull,
} from "./audit_serializers.ts";

// ── 注入策略 ────────────────────────────────────────────────
export {
  INJECTION_LEVELS,
  resolveInjectionLevel,
  getInjectionLevel,
  serializersOf,
  detectAuditTarget,
} from "./injection_policy.ts";

export type {
  AuditTarget,
  InjectionLevel,
  SerializerKey,
  InjectionPolicy,
} from "./injection_policy.ts";

// ── 快照组装 ────────────────────────────────────────────────
export {
  buildAuditSnapshot,
  buildAuditSnapshotForTarget,
} from "./audit_snapshot.ts";

export type {
  AuditSnapshotOptions,
} from "./audit_snapshot.ts";

// ── 审计提示词 ──────────────────────────────────────────────
export {
  AUDIT_TARGET_NAMES,
  STRUCTURED_JUDGMENT_PROTOCOL,
  buildAuditSystemPrompt,
  buildAuditPromptFromMessage,
  buildAuditLocalReplyPrompt,
} from "./audit_prompts.ts";

// ── 推荐问题生成 ────────────────────────────────────────────
export {
  AUDIT_COMMON_QUESTIONS,
  generateAuditSuggestions,
} from "./audit_suggestions.ts";

export type {
  AuditSuggestOptions,
} from "./audit_suggestions.ts";
