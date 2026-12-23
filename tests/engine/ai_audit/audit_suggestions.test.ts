/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 推荐问题生成单测
 * 覆盖：通用池条数与维度、高冲突、低一致性、神数互证、时辰敏感、
 * 已知事件、低置信度、空数据兜底。
 */

import { describe, it, expect } from "vitest";
import {
  AUDIT_COMMON_QUESTIONS,
  generateAuditSuggestions,
} from "../../../src/engine/ai_audit/audit_suggestions.ts";
import type { FullXMSYReport } from "../../../src/engine/types.ts";

const emptyReport = {} as unknown as FullXMSYReport;

describe("AUDIT_COMMON_QUESTIONS 通用池", () => {
  it("不少于 12 条且覆盖 R2-R8 维度", () => {
    expect(AUDIT_COMMON_QUESTIONS.length).toBeGreaterThanOrEqual(12);
    const joined = AUDIT_COMMON_QUESTIONS.join("");
    expect(joined).toContain("四柱"); // R2 排盘校验
    expect(joined).toContain("神煞"); // R3 结论复核
    expect(joined).toContain("矛盾"); // R4 冲突裁决
    expect(joined).toContain("条文"); // R5 条文互验
    expect(joined).toContain("时辰"); // R6 时辰反推
    expect(joined).toContain("流年"); // R7 流年对照
    expect(joined).toContain("同源"); // R8 神数互校
  });

  // R9 n3: 三动作导向问题必须存在（分析/判定/检查）
  it("通用池含「分析/判定/检查」三动作导向问题", () => {
    const joined = AUDIT_COMMON_QUESTIONS.join("");
    expect(joined).toContain("「分析」");
    expect(joined).toContain("「判定」");
    expect(joined).toContain("「检查」");
  });
});

describe("generateAuditSuggestions 动态场景", () => {
  it("空报告 → 通用池兜底", () => {
    const s = generateAuditSuggestions(emptyReport);
    expect(s.length).toBeGreaterThan(0);
    expect(s).toEqual(AUDIT_COMMON_QUESTIONS.slice(0, 6));
  });

  it("verification 高冲突 → 生成冲突裁决问题", () => {
    const report = {} as unknown as FullXMSYReport;
    const verification = {
      overallConfidence: 40,
      systemScores: { 八字: 60 },
      crossValidation: [],
      conflicts: [
        {
          systems: ["八字", "紫微"],
          aspect: "婚恋时点",
          descriptions: [],
          severity: "high",
          possibleCause: "",
        },
      ],
      suggestions: [],
    } as any;
    const s = generateAuditSuggestions(report, { verification });
    expect(s[0]).toContain("婚恋时点");
    expect(s[0]).toContain("八字 vs 紫微");
    expect(s[0]).toContain("哪个更可信");
  });

  // R9 n3: 高冲突问题必须带三动作标记块
  it("verification 高冲突 → 三动作标记块（分析/判定/检查）", () => {
    const report = {} as unknown as FullXMSYReport;
    const verification = {
      overallConfidence: 40,
      systemScores: { 八字: 60 },
      crossValidation: [],
      conflicts: [
        {
          systems: ["八字", "紫微"],
          aspect: "婚恋时点",
          descriptions: [],
          severity: "high",
          possibleCause: "紫微四化口径差异",
        },
      ],
      suggestions: [],
    } as any;
    const s = generateAuditSuggestions(report, { verification });
    expect(s[0]).toContain("【分析】");
    expect(s[0]).toContain("【判定】");
    expect(s[0]).toContain("【检查】");
    expect(s[0]).toContain("紫微四化口径差异"); // possibleCause 透传
  });

  // R9 n3: 冲突总数 ≥ 3 → 汇总排序 + 判定 + 检查清单
  it("verification 冲突总数 ≥ 3 → 汇总排序判定检查问题", () => {
    const report = {} as unknown as FullXMSYReport;
    const makeConflict = (aspect: string) => ({
      systems: ["八字", "紫微"],
      aspect,
      descriptions: [],
      severity: "high" as const,
      possibleCause: "",
    });
    const verification = {
      overallConfidence: 30,
      systemScores: { 八字: 40 },
      crossValidation: [],
      conflicts: [makeConflict("婚恋时点"), makeConflict("事业起伏"), makeConflict("健康走势")],
      suggestions: [],
    } as any;
    const s = generateAuditSuggestions(report, { verification });
    expect(s.join("")).toContain("共有 3 处跨系统冲突");
    expect(s.join("")).toContain("按严重度排序");
    expect(s.join("")).toContain("【判定】");
    expect(s.join("")).toContain("【检查】");
  });

  it("crossSystemReport 低一致 → 一致性低问题", () => {
    const report = {
      crossSystemReport: { overallAgreement: 0.45 },
    } as unknown as FullXMSYReport;
    const s = generateAuditSuggestions(report);
    expect(s.join("")).toContain("45%");
    expect(s.join("")).toContain("分歧");
    // R9 n3: 带分析/检查动作标记
    expect(s.join("")).toContain("【分析】");
    expect(s.join("")).toContain("【检查】");
  });

  it("大定/铁板/邵子齐备 → 神数互证问题", () => {
    const report = {
      dadingResult: { core: { total: 4321 } },
      tiebanResult: { taixuanTotal: 5678 },
      shaoziResult: { factSum: 90 },
    } as unknown as FullXMSYReport;
    const s = generateAuditSuggestions(report);
    expect(s.join("")).toContain("4321");
    expect(s.join("")).toContain("5678");
    expect(s.join("")).toContain("同源");
  });

  it("hourSensitivity 低确定性 → 时辰校正问题", () => {
    const report = {
      hourSensitivity: { certainty: "low", certaintyScore: 30, recommendedHourName: "午" },
    } as unknown as FullXMSYReport;
    const s = generateAuditSuggestions(report);
    expect(s.join("")).toContain("时辰");
    expect(s.join("")).toContain("校正");
  });

  it("knownEvents 存在 → 流年吻合度问题", () => {
    const report = {
      knownEvents: [{ year: 2018, description: "结婚", eventType: "MARRIAGE_FORMATION", importance: 1 }],
    } as any;
    const s = generateAuditSuggestions(report);
    expect(s.join("")).toContain("2018");
    expect(s.join("")).toContain("流年");
  });

  it("verification 低置信度体系 → 低分原因问题", () => {
    const report = {} as unknown as FullXMSYReport;
    const verification = {
      overallConfidence: 60,
      systemScores: { 八字: 80, 铁板: 35 },
      crossValidation: [],
      conflicts: [],
      suggestions: [],
    } as any;
    const s = generateAuditSuggestions(report, { verification });
    expect(s.join("")).toContain("铁板");
    expect(s.join("")).toContain("置信度较低");
    // R9 n3: 判定根因 + 检查定位字段
    expect(s.join("")).toContain("【判定】");
    expect(s.join("")).toContain("【检查】");
    expect(s.join("")).toContain("35分");
  });

  it("limit 生效", () => {
    const s = generateAuditSuggestions(emptyReport, { limit: 3 });
    expect(s.length).toBe(3);
  });
});
