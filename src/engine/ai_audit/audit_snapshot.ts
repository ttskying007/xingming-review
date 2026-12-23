/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 审计快照组装器
 *
 * 依据注入策略（injection_policy）选择序列化器集合，将 FullXMSYReport
 * 组装为结构化 Markdown 审计快照。快照是纯只读的「已有字段 → 文本」
 * 转换，不重新排盘、不重算验证。
 */

import type { FullXMSYReport, KnownHistoryEvent } from "../types.ts";
import {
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
import {
  getInjectionLevel,
  resolveInjectionLevel,
  type AuditTarget,
  type InjectionLevel,
  type SerializerKey,
} from "./injection_policy.ts";

/** 序列化器注册表（key → 函数；events 序列化器额外接收 knownEvents） */
const SERIALIZER_MAP: Record<SerializerKey, (r: FullXMSYReport, knownEvents?: KnownHistoryEvent[]) => string> = {
  bazi: serializeBaziFull,
  ziwei: serializeZiweiFull,
  qizheng: serializeQizhengFull,
  tieban: serializeTiebanFull,
  shaozi: serializeShaoziFull,
  huangji: serializeHuangjiFull,
  dading: serializeDadingFull,
  cross: serializeCrossResults,
  events: serializeEventsForAudit,
  fengshui: serializeFengshuiFull,
};

export interface AuditSnapshotOptions {
  /** 快照标题（默认 "【审计数据快照】"） */
  title?: string;
  /** 单段最大行数（超出截断，用于 L1 摘要版控制 token） */
  maxLinesPerSection?: number;
  /** 用户已知事件/六亲（仅 events 序列化器消费，注入流年对照审计） */
  knownEvents?: KnownHistoryEvent[];
}

/**
 * 按注入级别组装审计快照。
 * @param level L1/L2/L3
 * @param opts.maxLinesPerSection 可选行数上限（默认不限）
 */
export function buildAuditSnapshot(
  report: FullXMSYReport,
  level: InjectionLevel,
  opts?: AuditSnapshotOptions,
): string {
  const policy = getInjectionLevel(level);
  return assembleSnapshot(report, policy.serializers, level, opts);}

/**
 * 按审计目标组装审计快照（自动解析注入级别与序列化器集合）。
 * @param target 审计目标（R2-R8）
 */
export function buildAuditSnapshotForTarget(
  report: FullXMSYReport,
  target: AuditTarget,
  opts?: AuditSnapshotOptions,
): { snapshot: string; policy: ReturnType<typeof resolveInjectionLevel> } {
  const policy = resolveInjectionLevel(target);
  const snapshot = assembleSnapshot(report, policy.serializers, policy.level, opts);
  return { snapshot, policy };
}

/** 内部组装：按序列化器键集合依序执行并拼装 */
function assembleSnapshot(
  report: FullXMSYReport,
  keys: SerializerKey[],
  level: InjectionLevel,
  opts?: AuditSnapshotOptions,
): string {
  const title = opts?.title ?? "【审计数据快照】";
  const lines: string[] = [
    title,
    `注入级别：${level}｜体系：${keys.length} 个`,
    "以下数据由本地排盘引擎生成，仅供 AI 复核使用：",
    "",
  ];
  for (const key of keys) {
    let section = SERIALIZER_MAP[key](report, opts?.knownEvents);
    if (opts?.maxLinesPerSection && opts.maxLinesPerSection > 0) {
      const rows = section.split("\n");
      if (rows.length > opts.maxLinesPerSection) {
        section = `${rows.slice(0, opts.maxLinesPerSection).join("\n")}\n（…共 ${rows.length} 行，已截断）`;
      }
    }
    lines.push(section, "");
  }
  lines.push("---", "审计约束：请仅基于上述快照数据作答，不得编造快照中不存在的数据。");
  return lines.join("\n");
}
