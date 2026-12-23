/**
 * 邵子神数逐年应期事件引擎（P1）
 *
 * 消费 calculateShaozi().yearlyClauses（流年条文），映射为年级 EventWindow[]。
 * 与铁板同构；概念红线：邵子无八字式大运，个人走流年批算——本引擎只输出
 * 流年窗口，不构造大运时间轴。
 *
 * 概率口径（诚实化）：事件基础权重 × 置信度修正 × 匹配方式因子
 * （exact 1.0 / nearest 0.85 / none 不产出），启发式估计非必然断语。
 */
import type { EventWindow, EventSystemDetail, EventType } from "../types.ts";
import { noteUnregisteredEventType, unregisteredEventTypeSkips } from '../common/event_weight_registry.ts'; // B3973：未登记事件权重跳过登记
import { lookupClauseEvents } from "../cross_system/clause_event_lookup.ts";
import { tagClauseText } from "../common/event_keyword_rules.ts";
import { toDirectionalProbability } from "../common/event_engine_shared.ts";
import type { ShaoziResult } from "./shaozi_engine.ts";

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

const MATCH_FACTOR: Record<"exact" | "nearest" | "none", number> = {
  exact: 1.0, nearest: 0.7, none: 0, // nearest 0.85→0.7：远距条文降权（经验建模，developer_note 性质）
};

/**
 * 邵子流年条文 → 年级 EventWindow[]
 */
export function shaoziYearlyToEventWindows(
  result: ShaoziResult,
): EventWindow[] {
  const windows: EventWindow[] = [];
  for (const yc of result.yearlyClauses ?? []) {
    if (yc.matchMethod === "none") continue;
    if (!yc.clauseId && !yc.clause) continue;
    // 远距近邻条文降级：非 exact 且置信度 < 0.65 的近邻条文不产出事件窗（只展示原文）；
    // 经验建模阈值，非古籍原文（2026-08-27 产品口径）
    if (yc.matchMethod !== "exact" && yc.confidence < 0.65) continue;
    const tags = yc.clauseId != null ? lookupClauseEvents("shaozi", yc.clauseId) : [];
    const finalTags = tags.length > 0 ? tags : yc.clause ? tagClauseText(yc.clause) : [];
    if (finalTags.length === 0) continue;

    const factor = MATCH_FACTOR[yc.matchMethod];
    for (const et of finalTags) {
      // B3973：**未登记的事件类型不再给默认概率**（旧写法 `?? 0.28` 会让漏登记的类型照样产出事件窗，
      // 而 0.28 是“中等偏高”的概率，读者看不出这条没有依据）。跳过并登记。
      const base = EVENT_BASE_WEIGHT[et];
      if (base === undefined) {
        if (!unregisteredEventTypeSkips('shaozi').includes(et)) noteUnregisteredEventType('shaozi', et);
        continue;
      }
      // 零锚斜坡：低置信度条文落低区间（同铁板口径）；经验建模（developer_note 性质），非古籍原文；
      // B533：融合出口方向语义映射（见 event_engine_shared.toDirectionalProbability），
      // 内部 base×置信×匹配修正保持「条文强度」语义不变
      const probability = toDirectionalProbability(et, Math.max(0, Math.min(1, base * (0.3 + 0.9 * yc.confidence) * factor)));
      const evidence: string[] = [
        `邵子流年条文${yc.clauseId != null ? ` #${yc.clauseId}` : ""}：「${yc.clause ?? ""}」（${yc.subcategory}，域：${yc.domain}）`,
        `匹配方式：${yc.matchMethod} · 流年太玄数 ${yc.liunianTaixuan}`,
      ];
      if (yc.formula) evidence.push(`推算公式：${yc.formula}`);
      const detail: EventSystemDetail = {
        system: "shaozi",
        probability,
        confidence: Math.min(0.85, (0.5 + 0.35 * yc.confidence) * factor),
        basis: evidence,
        ruleIds: yc.clauseId != null ? [String(yc.clauseId)] : undefined,
        detail: "邵子流年批算（" + yc.year + "，周岁 " + yc.age + "）",
      };
      windows.push({
        eventType: et,
        year: yc.year,
        probability,
        confidence: detail.confidence,
        age: yc.age,
        condition: `${yc.age} 岁逢邵子流年条文命中（${yc.subcategory}·${yc.domain}，${yc.matchMethod} 匹配，可信度 ${(yc.confidence * 100).toFixed(0)}%）`,
        evidence,
        sourceSystems: ["shaozi"],
        systemDetails: [detail],
        // 神数条文层无大运/流年同向加持判定，一律引动档（不升关键）；exact 条文为真命中，nearest 近邻为推导
        tier: "manifestation",
        sourceQuality: yc.matchMethod === "exact" ? "authored" : "derived",
      });
    }
  }
  return windows;
}

/**
 * 邵子神煞流年（B1216 通道，一年一断）→ 年级 EventWindow[]（B208 接线）
 *
 * 权威口径：《陈抟神数秘旨》神煞流年法——本卦=后天命卦+动爻，变卦动爻=(混天和+人命数)%6，
 * 条文数=96气数+卦数，一年一断。此为交付包邵子流年应期正源；yearlyClauses 通道产出的
 * 六亲/命数本命事实条文属本命展示语义，不再作为流年事件窗主源（B207 审计结论）。
 *
 * @param result calculateShaozi 输出（须含 shenshaLiunianResult）
 * @param birthYear 出生年（公历），行 age 为虚岁 → year = birthYear + age - 1；缺省时窗年=虚岁（仅降级展示用）
 */
export function shaoziShenshaLiunianToEventWindows(
  result: ShaoziResult,
  birthYear?: number,
): EventWindow[] {
  const ss = result.shenshaLiunianResult;
  if (!ss?.rows?.length) return [];
  const windows: EventWindow[] = [];
  for (const row of ss.rows) {
    // 仅引擎域条文 ID 命中打标映射的行产窗（B208：裸域→引擎域换算在行生成侧完成）
    if (row.engineClauseId == null) continue;
    const tags = lookupClauseEvents("shaozi", row.engineClauseId);
    if (tags.length === 0) continue;
    const year = birthYear != null ? birthYear + row.age - 1 : row.age;
    for (const et of tags) {
      // B3973：**未登记的事件类型不再给默认概率**（旧写法 `?? 0.28` 会让漏登记的类型照样产出事件窗，
      // 而 0.28 是“中等偏高”的概率，读者看不出这条没有依据）。跳过并登记。
      const base = EVENT_BASE_WEIGHT[et];
      if (base === undefined) {
        if (!unregisteredEventTypeSkips('shaozi').includes(et)) noteUnregisteredEventType('shaozi', et);
        continue;
      }
      // 神煞流年条文为直查命中（clause 库真实条文），confidence 取 authored 口径 0.85 上限
      const probability = toDirectionalProbability(et, base * 0.85);
      const evidence: string[] = [
        `邵子神煞流年条文 #${row.tiaowenNo}：「${row.clause ?? ""}」（${row.hexName} ${row.yaoPos}爻，流年${row.liunianZhi}）`,
        `B1216 通道：本卦=${ss.benHexName} 动爻${ss.bianDongYao} → 变卦=${ss.bianHexName}；条文数=气数${row.qiShu}+卦数${row.guaShu}`,
      ];
      if (row.bihua) evidence.push(`十二辟卦：${row.bihua}`);
      const detail: EventSystemDetail = {
        system: "shaozi",
        probability,
        confidence: 0.72,
        basis: evidence,
        ruleIds: [String(row.engineClauseId)],
        detail: `邵子神煞流年（虚岁 ${row.age}，${year}）`,
      };
      windows.push({
        eventType: et,
        year,
        probability,
        confidence: detail.confidence,
        age: row.age,
        condition: `${row.age} 岁逢邵子神煞流年条文命中（${row.hexName} ${row.yaoPos}爻）`,
        evidence,
        sourceSystems: ["shaozi"],
        systemDetails: [detail],
        tier: "manifestation",
        sourceQuality: row.clause ? "authored" : "derived",
      });
    }
  }
  return windows;
}
