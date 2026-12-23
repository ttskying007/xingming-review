/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 推荐问题生成器
 *
 * 两类推荐：
 *   1. AUDIT_COMMON_QUESTIONS  静态通用池（覆盖 R2-R8 全部审计维度）
 *   2. generateAuditSuggestions 动态智能池（基于 report 实际数据信号生成）
 * 无数据信号时以通用池兜底。
 */

import type { FullXMSYReport, KnownHistoryEvent } from "../types.ts";
import type { VerificationResult } from "../ai_verification/verification_engine.ts";

/** 静态通用池：覆盖 R2 排盘校验 ~ R8 神数互校 */
export const AUDIT_COMMON_QUESTIONS: string[] = [
  "请审计本次排盘的四柱干支与紫微宫位是否正确",
  "检查八字与紫微之间是否有矛盾点，应该信哪个",
  "七政四余的星曜落宫与亮度判定是否合理",
  "铁板、邵子、大定三者是否同源于一套数理体系？请比较它们的数理起点",
  "帮我校验 2018 年的流年，哪个系统排的最准",
  "我的出生时辰需要校正吗？如何反推",
  "这些神煞的吉凶结论是否有冲突",
  "大定的本命数推导有没有更优解法",
  "铁板神数的条文与我的八字格局能否相互印证",
  "紫微斗数的四化与七政四余的星曜力量结论一致吗",
  "皇极经世的逐年分值与八字大运趋势是否吻合",
  "请把跨系统验证中发现的所有矛盾按严重度排序，并给出取信建议",
  "我的命盘整体一致性如何？最弱的一环是哪个体系",
  // R9 n3: 三动作导向问题（分析/判定/检查），引导 AI 结构化作答而非敷衍
  "请对命盘做一次结构化「分析」：摆出各体系核心结论数据，推演其内在逻辑是否自洽",
  "请对八字与紫微的冲突点做「判定」：采信哪方、置信度多少、反对方依据是什么",
  "请给出「检查」清单：为验证本次排盘正确性，逐项核对哪些快照字段",
];

/** 动态智能池生成上限 */
const DEFAULT_SUGGESTION_LIMIT = 6;

export interface AuditSuggestOptions {
  /** 可选：验证引擎产出（含 conflicts / systemScores），用于高冲突与低置信度分支 */
  verification?: VerificationResult | null;
  /** 用户已知事件/六亲（已知事件 → 流年吻合度分支） */
  knownEvents?: KnownHistoryEvent[];
  /** 返回条数上限（默认 6） */
  limit?: number;
}

/**
 * 基于 report 数据信号生成智能审计推荐问题。
 * 信号优先级：验证冲突(high) > 跨系统低一致 < 神数可互证 > 时辰敏感 > 已知事件 > 体系低置信度。
 */
export function generateAuditSuggestions(
  report: FullXMSYReport,
  opts?: AuditSuggestOptions,
): string[] {
  const out: string[] = [];
  const limit = opts?.limit ?? DEFAULT_SUGGESTION_LIMIT;
  const verification = opts?.verification ?? null;

  // 1. 高严重度冲突（来自验证引擎）——R9 n3 三动作引导：分析矛盾→判定取信→检查字段
  if (verification) {
    const high = verification.conflicts.filter((c) => c.severity === "high");
    for (const c of high.slice(0, 2)) {
      const systems = c.systems.join(" vs ");
      const cause = c.possibleCause ? `（引擎推断可能原因：${c.possibleCause}）` : "";
      out.push(
        `检测到「${c.aspect}」的 high 级冲突（${systems}）：【分析】矛盾双方的数据依据是什么？【判定】哪个更可信（带置信度）？【检查】核对哪些快照字段可确认？${cause}`,
      );
    }
    // 1b. 冲突总数 ≥ 3 → 汇总排序 + 逐项判定 + 检查清单
    if (verification.conflicts.length >= 3) {
      out.push(
        `共有 ${verification.conflicts.length} 处跨系统冲突：按严重度排序逐项【判定】采信哪方，并给出验证每项判定的【检查】清单`,
      );
    }
  } else if (report.conflictAuditLogs?.length) {
    out.push(
      `检测到 ${report.conflictAuditLogs.length} 处冲突制化记录，请按严重度审计这些冲突并给出取信建议`,
    );
  }

  // 2. 跨系统整体一致性偏低 —— 分析分歧点 + 检查分歧字段
  const cs = report.crossSystemReport;
  if (cs?.overallAgreement !== undefined && cs.overallAgreement < 0.6) {
    out.push(
      `跨系统整体一致性较低（${Math.round(cs.overallAgreement * 100)}%）：【分析】主要分歧出在哪里？【检查】哪些体系的哪些字段分歧最大？`,
    );
  }

  // 3. 神数数理可互证（大定/铁板/邵子齐备）
  const d = report.dadingResult;
  const tb = report.tiebanResult;
  const sz = report.shaoziResult;
  if (d && tb && sz) {
    out.push(
      `大定本命数${(d.core as any)?.total ?? "?"}与铁板太玄总数${tb.taixuanTotal ?? "?"}、邵子FactSum${sz.factSum ?? "?"}能相互印证吗？三套数理是否同源？`,
    );
  }

  // 4. 时辰敏感性
  const hs = report.hourSensitivity as any;
  if (hs?.certainty === "low" || (hs?.certaintyScore !== undefined && hs.certaintyScore < 50)) {
    out.push(
      `出生时辰确定性较低（${hs.certaintyScore ?? "?"}分${hs.recommendedHourName ? `，建议${hs.recommendedHourName}时` : ""}），是否建议时辰校正？`,
    );
  } else if (hs?.certainty === "medium") {
    out.push("出生时间对命盘影响大吗？是否需要时辰校正？");
  }

  // 5. 已知事件 → 流年吻合度
  const known = opts?.knownEvents;
  if (Array.isArray(known) && known.length) {
    const ev = known[0];
    out.push(
      `${ev.year}年${ev.description || ev.eventType || "事件"}，哪个系统的流年预测最吻合？`,
    );
  }

  // 6. 验证引擎低置信度体系 —— 判定根因 + 检查定位字段
  if (verification) {
    const lowSystems = Object.entries(verification.systemScores)
      .filter(([, score]) => score > 0 && score < 50)
      .slice(0, 2);
    for (const [sys, score] of lowSystems) {
      out.push(
        `「${sys}」置信度较低（${score}分）：【判定】是排盘参数还是推演口径问题？【检查】核对哪些快照字段可定位根因？`,
      );
    }
  }

  // 7. 神数条文存在但交叉引用缺失 → 条文互验
  if (!out.length && (tb?.clauses?.length || sz?.clauses?.length) && !cs) {
    out.push("铁板/邵子条文与八字、紫微结论能相互印证吗？有矛盾的条文有哪些？");
  }

  // 兜底：静态通用池
  if (!out.length) {
    return [...AUDIT_COMMON_QUESTIONS].slice(0, limit);
  }

  return out.slice(0, limit);
}
