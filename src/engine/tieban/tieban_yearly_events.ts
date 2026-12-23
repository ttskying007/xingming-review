/**
 * 铁板神数逐年应期事件引擎（P1）
 *
 * 消费 calculateTieban().yearlyClauses（流年条文），将条文号/文本映射为
 * EventType 事件窗（年级应期，month 留空）。
 *
 * 口径（诚实化）：
 * - 概率 = 事件类型基础权重 × 条文置信度修正，启发式估计非必然断语
 * - clauseId 可查打标映射优先；否则用关键词即时打标（tagClauseText）
 */
import type { EventWindow, EventSystemDetail, EventType } from "../types.ts";
import { noteUnregisteredEventType, unregisteredEventTypeSkips } from '../common/event_weight_registry.ts'; // B3973：未登记事件权重跳过登记
import { lookupClauseEvents } from "../cross_system/clause_event_lookup.ts";
import { tagClauseText } from "../common/event_keyword_rules.ts";
import { toDirectionalProbability } from "../common/event_engine_shared.ts";
import type { TiebanResult } from "./tieban_engine.ts";

/** 各事件类型基础概率权重（铁板流年条文命中时） */
const EVENT_BASE_WEIGHT: Partial<Record<EventType, number>> = {
  MARRIAGE_FORMATION: 0.5, MARRIAGE_CONFLICT: 0.42,
  PREGNANCY_SIGNAL: 0.45, BIRTH_SIGNAL: 0.42,
  CAREER_RISE: 0.46, CAREER_BLOCK: 0.4,
  WEALTH_GAIN: 0.48, WEALTH_LOSS: 0.4,
  PROPERTY_EVENT: 0.38, PARENT_EVENT: 0.35,
  SIBLING_EVENT: 0.32, HEALTH_EVENT: 0.36,
  MIGRATION_EVENT: 0.34, LEGAL_CONFLICT: 0.3,
  EXAM_CERTIFICATION: 0.38, REPUTATION_EVENT: 0.3,
};

/**
 * 铁板流年条文 → 年级 EventWindow[]
 * @param result calculateTieban 输出
 * @param birthYear 出生年（可选，用于 age）
 */
export function tiebanYearlyToEventWindows(
  result: TiebanResult,
  birthYear?: number,
): EventWindow[] {
  const windows: EventWindow[] = [];
  for (const yc of result.yearlyClauses ?? []) {
    if (!yc.clauseId && !yc.clause) continue;
    // 远距条文不产出事件窗：出窗门槛 idDiff≤10（2026-08-28 B 线数量收敛口径）；
    // idDiff 11-28 条文仍随 yearlyClauses 原始数据完整展示原文（NumerologyPanel 消费不受影响），
    // 仅不再产出事件窗（经验建模阈值，非古籍原文）。
    // 兼容兜底：旧数据/外部 fixture 无 idDiff 时——exact===false 视为近邻不可信剪除；
    // 其余（exact 或全缺字段）回退原 confidence<0.5 门，防历史结果整段清零
    if (yc.idDiff != null) {
      if (yc.idDiff > 10) continue;
    } else if (yc.exact === false) {
      continue;
    } else if (yc.confidence < 0.5) {
      continue;
    }
    // 打标：优先条文号映射，回退即时关键词打标
    const tags = yc.clauseId != null
      ? lookupClauseEvents("tieban", yc.clauseId)
      : [];
    const finalTags = tags.length > 0 ? tags
      : yc.clause ? tagClauseText(yc.clause) : [];
    if (finalTags.length === 0) continue;

    for (const et of finalTags) {
      // B3973：**未登记的事件类型不再给默认概率**（旧写法 `?? 0.28` 会让漏登记的类型照样产出事件窗，
      // 而 0.28 是“中等偏高”的概率，读者看不出这条没有依据）。跳过并登记。
      const base = EVENT_BASE_WEIGHT[et];
      if (base === undefined) {
        if (!unregisteredEventTypeSkips('tieban').includes(et)) noteUnregisteredEventType('tieban', et);
        continue;
      }
      // 零锚斜坡：概率随置信度线性展开，低置信度条文落低区间（原 min(0.95, base*(0.75+0.4*conf)) 地板过高）；
      // 系数为经验建模（developer_note 性质），非古籍原文；
      // B533：融合出口方向语义映射（见 event_engine_shared.toDirectionalProbability），
      // 内部 base×置信修正保持「条文强度」语义不变
      const probability = toDirectionalProbability(et, Math.max(0, Math.min(1, base * (0.3 + 0.9 * yc.confidence))));
      const evidence: string[] = [
        `铁板流年条文${yc.clauseId != null ? ` #${yc.clauseId}` : ""}：「${yc.clause ?? ""}」（域：${yc.domain}）`,
        `推算口径：${yc.formula || "太玄数累加"}`,
      ];
      const detail: EventSystemDetail = {
        system: "tieban",
        probability,
        confidence: Math.min(0.85, 0.5 + 0.35 * yc.confidence),
        basis: evidence,
        ruleIds: yc.clauseId != null ? [String(yc.clauseId)] : undefined,
        detail: `铁板流年应期（${yc.year}，${yc.age} 岁）`,
      };
      windows.push({
        eventType: et,
        year: yc.year,
        probability,
        confidence: detail.confidence,
        age: yc.age,
        condition: `${yc.age} 岁逢铁板流年条文命中（域 ${yc.domain}，可信度 ${(yc.confidence * 100).toFixed(0)}%）`,
        evidence,
        sourceSystems: ["tieban"],
        systemDetails: [detail],
        // 神数条文层无大运/流年同向加持判定，一律引动档（不升关键）；
        // sourceQuality 按命中性质区分：exact（idDiff=0）=authored，近邻推导=derived（不参与融合升档）
        tier: "manifestation",
        sourceQuality: yc.exact ? "authored" : "derived",
      });
    }
  }
  return windows;
}
