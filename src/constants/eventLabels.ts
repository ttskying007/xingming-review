/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { EventType } from '../engine/types';

/**
 * B5586 —— **命理事件类型（21 种）→ 中文**。此前 `Record<string, string>` 只登记了 18 种，
 * 缺 `PARENT_EVENT` / `SIBLING_EVENT` / `OTHER_EVENT`：
 * - `CaseComparisonTool` 退回「相关事件」（信息丢失）；
 * - `period_reading_engine` 的句内短标签退回 **原码** ⇒ 百年批算正文出现 `(PARENT_EVENT)`。
 * 现在 `satisfies Record<EventType, string>`：少一种 ⇒ tsc 红。
 */
export const EVENT_LABELS = {
  MARRIAGE_FORMATION: "💍 成婚/婚恋缔结",
  MARRIAGE_CONFLICT: "⚠️ 婚姻冲突",
  PREGNANCY_SIGNAL: "🤰 成孕信号",
  PREGNANCY_STABILITY: "🧘 胎孕稳定",
  PREGNANCY_LOSS: "⚠️ 胎停流产",
  BIOCHEMICAL_PREGNANCY: "⚠️ 生化妊娠",
  BIRTH_SIGNAL: "👶 子女出生",
  CHILD_RISK: "⚠️ 子女风险",
  CAREER_RISE: "💼 事业上升",
  CAREER_BLOCK: "⚠️ 事业阻滞",
  WEALTH_GAIN: "💰 进财",
  WEALTH_LOSS: "⚠️ 破财",
  PROPERTY_EVENT: "🏠 田宅置业",
  HEALTH_EVENT: "🏥 健康事件",
  MIGRATION_EVENT: "✈️ 迁移",
  LEGAL_CONFLICT: "⚖️ 官非",
  EXAM_CERTIFICATION: "📝 考证",
  REPUTATION_EVENT: "🎖️ 荣誉",
  PARENT_EVENT: "👴 父母/长辈事件",
  SIBLING_EVENT: "🤝 手足事件",
  OTHER_EVENT: "📌 其他事件",
} satisfies Record<EventType, string>;

/**
 * B5586：事件码 → 中文（出口统一走这里；未知码写「相关事件」，**不印原码**）。
 */
export function formatEventType(code: string | null | undefined): string {
  const k = String(code ?? '').trim();
  if (!k) return '—';
  return (EVENT_LABELS as Record<string, string>)[k] ?? '相关事件';
}
