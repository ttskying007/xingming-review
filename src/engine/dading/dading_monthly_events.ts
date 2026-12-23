/**
 * 大定三盘流月事件引擎（P1）
 *
 * 消费 DadingResult.liunian（DaDingLiuNianResult：体系②马川断流年法诀），
 * 将每流年 12 流月的「断流月诀命中条文 + 流月卦」打标为月级 EventWindow[]。
 *
 * 诚实化口径：
 * - 断流月诀为权威触发源（liuYueJue 规则库），非臆造
 * - 月级概率在年基础上乘 0.7 衰减（月级不确定性更高，压低断语强度）
 */
import type { EventWindow, EventSystemDetail, EventType } from "../types.ts";
import { noteUnregisteredEventType, unregisteredEventTypeSkips } from '../common/event_weight_registry.ts'; // B3977
import { tagClauseText } from "../common/event_keyword_rules.ts";
import { NEGATIVE_EVENTS, clampEventProbability, buildEventSystemDetail } from "../common/event_engine_shared.ts";
import type { DaDingLiuNianResult } from "./dading_liunian_runner.ts";

const EVENT_BASE_WEIGHT: Partial<Record<EventType, number>> = {
  MARRIAGE_FORMATION: 0.4, MARRIAGE_CONFLICT: 0.34,
  PREGNANCY_SIGNAL: 0.36, BIRTH_SIGNAL: 0.34,
  CAREER_RISE: 0.4, CAREER_BLOCK: 0.36,
  WEALTH_GAIN: 0.42, WEALTH_LOSS: 0.38,
  PROPERTY_EVENT: 0.32, HEALTH_EVENT: 0.34,
  MIGRATION_EVENT: 0.3, LEGAL_CONFLICT: 0.28,
  EXAM_CERTIFICATION: 0.32, REPUTATION_EVENT: 0.26,
};

/** 断流月诀确定性关键词 → 事件域（优先级高于通用打标） */
export const DADING_JUE_KEYWORD_MAP: Array<{ re: RegExp; tag: EventType }> = [
  { re: /必病|疾|痛/, tag: "HEALTH_EVENT" },
  { re: /损财|退财|破财|亏/, tag: "WEALTH_LOSS" },
  { re: /不安|忧|灾|凶/, tag: "CAREER_BLOCK" },
  { re: /婚|娶|嫁|姻/, tag: "MARRIAGE_FORMATION" },
];

/**
 * 大定流年 × 12 流月 → 月级 EventWindow[]
 * @param refYear 定位流年干支对应公历年的参考年（默认取流年表首年的目标，由调用方传入当前公历年）
 * @param yearlySupport 可选流年层事件窗集合（多层同向口径，2026-08-28）：提供时，仅当同年同事件类型（精确匹配，非域族宽放）
 *   存在流年窗时月窗才产出（流月不独立判事件，只作流年应期定位）；不传则维持原全量出窗（向后兼容）
 */
export function dadingMonthlyToEventWindows(
  liunian: DaDingLiuNianResult,
  birthYear?: number,
  refYear?: number,
  yearlySupport?: EventWindow[],
): EventWindow[] {
  const anchorYear = refYear ?? birthYear ?? new Date().getFullYear();
  // 流年层支撑索引：year|eventType → 存在（仅统计大定自身流年窗）
  const supported = new Set<string>();
  if (yearlySupport) {
    for (const w of yearlySupport) {
      if (!w.sourceSystems?.includes("dading")) continue;
      supported.add(`${w.year}|${w.eventType}`);
    }
  }
  const windows: EventWindow[] = [];
  for (const year of liunian.years ?? []) {
    for (const mo of year.liuYue ?? []) {
      const tags = new Set<EventType>();
      // 断流月诀命中条文（权威源）
      for (const j of mo.jue ?? []) {
        let hit = false;
        for (const rule of DADING_JUE_KEYWORD_MAP) {
          if (rule.re.test(j)) { tags.add(rule.tag); hit = true; }
        }
        if (!hit) {
          for (const et of tagClauseText(j)) tags.add(et);
        }
      }
      // 流月卦名辅助
      if (mo.gua) {
        for (const et of tagClauseText(mo.gua)) tags.add(et);
      }
      if (tags.size === 0) continue;

      const yearFromGz = yearGzToYear(year.gz, anchorYear);
      if (yearFromGz == null) continue;
      const monthIdx = mo.yueGz ? monthGzIndex(mo.yueGz) : undefined;
      if (monthIdx == null) continue;

      for (const et of tags) {
        // 多层同向口径：有流年层支撑集合时，同年同域无流年窗 → 月窗不产出（流月仅作应期定位）
        if (yearlySupport && !supported.has(`${yearFromGz}|${et}`)) continue;
        // B3977：与 B3973 同一口径 —— 未登记事件类型**不给默认概率**（旧写法兜 0.22），跳过并登记
        const base = EVENT_BASE_WEIGHT[et];
        if (base === undefined) {
          if (!unregisteredEventTypeSkips('dading').includes(et)) noteUnregisteredEventType('dading', et);
          continue;
        }
        const negative = NEGATIVE_EVENTS.has(et);
        // 月级衰减 0.7，凶向再乘 0.95 压低
        const factor = (negative ? 0.95 : 1.0) * 0.7;
        const probability = clampEventProbability(base * factor, 0.9);
        const evidence: string[] = [
          `流月 ${year.gz} ${mo.yueGz} · 流月卦「${mo.gua ?? "—"}」 · 流月数 [${(mo.liuYueShu ?? []).join(", ")}]`,
          ...(mo.jue ?? []),
        ];
        const detail = buildEventSystemDetail({
          system: "dading",
          probability,
          confidence: 0.45,
          basis: evidence,
          detail: `大定三盘流月应期（${yearFromGz} 年 ${monthIdx} 月）`,
        });
        windows.push({
          eventType: et,
          year: yearFromGz,
          month: monthIdx,
          age: birthYear != null ? Math.max(0, yearFromGz - birthYear) : 0,
          probability,
          confidence: detail.confidence,
          condition: `${yearFromGz} 年 ${monthIdx} 月断流月诀命中「${mo.jue?.[0] ?? mo.yueGz}」，映射至该事件域（月级，概率已衰减）`,
          evidence,
          sourceSystems: ["dading"],
          systemDetails: [detail],
          // 模板文本在人工条文映射补齐前一律引动档（不升关键）
          tier: "manifestation",
          sourceQuality: "derived",
        });
      }
    }
  }
  return windows;
}

/** 流月干支（寅月起）→ 公历月 1-12；无法解析返回 undefined */
function monthGzIndex(gz: string): number | undefined {
  const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const ZHI = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
  const zhi = gz[1];
  const idx = ZHI.indexOf(zhi);
  return idx >= 0 ? idx + 1 : undefined;
}

/** 流年干支 → 公历年（60 甲子循环；返回离 refYear 最近的匹配年；失败返回 undefined） */
function yearGzToYear(gz: string, refYear: number): number | undefined {
  if (!gz || gz.length < 2) return undefined;
  const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const gi = GAN.indexOf(gz[0]);
  const zi = ZHI.indexOf(gz[1]);
  if (gi < 0 || zi < 0) return undefined;
  // 1984=甲子（序号 0）。求 60 甲子序号：甲子(0) 乙丑(1) … 癸亥(59)
  // 干支对：ganIdx = n % 10, zhiIdx = n % 12；同解 n ≡ gi (mod 10) 且 n ≡ zi (mod 12)
  let n = -1;
  for (let k = 0; k < 60; k++) {
    if (k % 10 === gi && k % 12 === zi) { n = k; break; }
  }
  if (n < 0) return undefined;
  // 使返回年落在 [refYear-59, refYear] 区间内（60 年一循环）
  const base = 1984 + n;
  const cycles = Math.floor((refYear - base) / 60);
  return base + cycles * 60;
}

