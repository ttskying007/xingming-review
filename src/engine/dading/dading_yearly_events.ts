/**
 * 大定神数流年应期事件引擎（P1）
 *
 * 消费 DadingResult.flow: FlowYearItem[]（84 年流年），将值年卦条文断语/
 * 用忌解释打标为年级 EventWindow[]。
 *
 * 数据源诚实标注：大定条文无独立 ID 通道到打标映射，本引擎使用
 * 关键词即时打标（event_keyword_rules）；吉凶分级以 level 字段为权威源。
 * B180 修复：打标源剔除合成 tips（宫位生克建议模板+吉凶煞名罗列）——
 * 探针实锤 CR 52/53 年中 49 年纯源自 tips（煞名「天禄/正禄」被[禄]正则命中、
 * 凶煞「官符」被[官]正则语义反差命中），LEGAL 34/39、EXAM 26/28 同源；
 * 打标源收窄为条文+用忌原文（岁冲建议等真判断如需保留应显式编码，
 * 不经文本打标混入）。
 */
import type { EventWindow, EventSystemDetail, EventType } from "../types.ts";
import { noteUnregisteredEventType, unregisteredEventTypeSkips } from '../common/event_weight_registry.ts'; // B3977
import { tagClauseText } from "../common/event_keyword_rules.ts";
import { NEGATIVE_EVENTS, clampEventProbability, buildEventSystemDetail, toDirectionalProbability } from "../common/event_engine_shared.ts";
import type { FlowYearItem } from "./dading_clauses.ts";

const EVENT_BASE_WEIGHT: Partial<Record<EventType, number>> = {
  MARRIAGE_FORMATION: 0.48, MARRIAGE_CONFLICT: 0.4,
  PREGNANCY_SIGNAL: 0.42,
  CAREER_RISE: 0.46, CAREER_BLOCK: 0.4,
  WEALTH_GAIN: 0.48, WEALTH_LOSS: 0.42,
  PROPERTY_EVENT: 0.36, HEALTH_EVENT: 0.38,
  PARENT_EVENT: 0.35, SIBLING_EVENT: 0.32,
  MIGRATION_EVENT: 0.34, LEGAL_CONFLICT: 0.32,
  EXAM_CERTIFICATION: 0.36, REPUTATION_EVENT: 0.3,
};

/** 吉凶等级 → 卦气近似分（0-100） */
const LEVEL_SCORE: Record<FlowYearItem["level"], number> = {
  "吉": 90, "小吉": 75, "平": 55, "小凶": 40, "凶": 22,
};

/**
 * 大定流年条目数组 → 年级 EventWindow[]
 * @param flow DadingResult.flow（年字段为 0 时跳过该条）
 * @param onlyFromYear 过滤起始公历年（可选）
 */
export function dadingFlowToEventWindows(
  flow: FlowYearItem[],
  onlyFromYear?: number,
): EventWindow[] {
  const windows: EventWindow[] = [];
  for (const f of flow) {
    if (!f.year) continue; // 未提供出生年，无法定位公历窗口
    if (onlyFromYear != null && f.year < onlyFromYear) continue;
    // 打标：值年卦卦辞原文+断语（B181：ciText 独立字段，不含逐年合成尾缀——
    // 「可制外事/防意外/守常不移」等断语模板曾致 MIG 语义反转/泛字误命中）
    // 与用忌解释（B180：合成 tips 与煞名罗列不承担事件打标，
    // 煞名与事件类型需专门映射通道，不得经由关键词正则混入）
    const textPool = [f.ciText ?? "", f.yjYear ? `用忌：${f.yjYear}` : ""];
    const tags = new Set<EventType>();
    for (const t of textPool) {
      if (!t) continue;
      for (const et of tagClauseText(t)) tags.add(et);
    }
    if (tags.size === 0) continue;

    // 判级归一：以「平」(55) 为中心对称偏离，平年 factor 恰为 1（修复原公式平年 1.04 反向增益）；
    // 偏离系数为经验建模（developer_note 性质），非古籍原文
    const deviation = (LEVEL_SCORE[f.level] - LEVEL_SCORE["平"]) / 100;
    for (const et of tags) {
      // B3977：与 B3973 同一口径 —— 未登记事件类型**不给默认概率**（旧写法兜 0.26），跳过并登记
        const base = EVENT_BASE_WEIGHT[et];
        if (base === undefined) {
          if (!unregisteredEventTypeSkips('dading').includes(et)) noteUnregisteredEventType('dading', et);
          continue;
        }
      const negative = NEGATIVE_EVENTS.has(et);
      const factor = negative ? 1 - deviation * 0.8 : 1 + deviation * 0.8;
      // B533：融合出口方向语义映射（见 event_engine_shared.toDirectionalProbability），
      // 内部 base×factor 保持「判级强度」语义不变
      const probability = toDirectionalProbability(et, clampEventProbability(base * factor, 0.95));
      const evidence: string[] = [
        `大定流年 ${f.gz}（${f.gua ?? "卦缺"}·${f.gong}宫·${f.level}）：「${f.clause}」`,
        f.shaJi.length ? `喜神：${f.shaJi.join("、")}` : "",
        f.shaXiong.length ? `凶煞：${f.shaXiong.join("、")}` : "",
        f.qi ? `气象：${f.qi}${f.qixie ? `·${f.qixie}` : ""}` : "",
      ].filter(Boolean);
      const detail = buildEventSystemDetail({
        system: "dading",
        probability,
        confidence: 0.52,
        basis: evidence,
        detail: `大定流年应期（${f.year} 年，${f.age} 岁 ${f.gz}）`,
      });
      windows.push({
        eventType: et,
        year: f.year,
        age: f.age,
        probability,
        confidence: detail.confidence,
        condition: `${f.age} 岁 ${f.gz} 流年判级「${f.level}」，条文关键词映射至该事件域（大定无条文 ID 映射，即时关键词打标）`,
        evidence,
        sourceSystems: ["dading"],
        systemDetails: [detail],
        // 模板文本在人工条文映射补齐前一律引动档（不升关键）
        tier: "manifestation",
        sourceQuality: "derived",
      });
    }
  }
  return windows;
}
