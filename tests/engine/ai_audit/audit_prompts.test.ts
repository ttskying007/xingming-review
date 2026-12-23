/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 提示词构建单测
 * 覆盖：系统提示词包含角色/审计子指令/输出规范/禁止事项、target 分支指令差异、
 * 消息便捷入口自动解析目标、离线降级模板。
 */

import { describe, it, expect } from "vitest";
import {
  buildAuditSystemPrompt,
  buildAuditPromptFromMessage,
  buildAuditLocalReplyPrompt,
  AUDIT_TARGET_NAMES,
  STRUCTURED_JUDGMENT_PROTOCOL,
} from "../../../src/engine/ai_audit/audit_prompts.ts";
import type { FullXMSYReport } from "../../../src/engine/types.ts";

const emptyReport = {} as unknown as FullXMSYReport;
const SNAPSHOT = "【审计数据快照】\n注入级别：L3\n【八字排盘】数据缺失";

describe("buildAuditSystemPrompt 结构", () => {
  it("包含角色、审计子指令、输出规范与禁止事项", () => {
    const prompt = buildAuditSystemPrompt(emptyReport, SNAPSHOT, "general");
    expect(prompt).toContain("命理反向审计员");
    expect(prompt).toContain("审计子指令");
    expect(prompt).toContain("你不得编造任何数据");
    expect(prompt).toContain("输出规范");
    expect(prompt).toContain("置信度（0-100）");
    expect(prompt).toContain("不可断");
    expect(prompt).toContain("禁止事项");
    expect(prompt).toContain("禁止编造古籍条文");
    expect(prompt).toContain("全量命盘快照");
    expect(prompt).toContain(SNAPSHOT);
  });

  it("target 分支下发不同审计任务", () => {
    const chart = buildAuditSystemPrompt(emptyReport, SNAPSHOT, "chart-check");
    expect(chart).toContain(AUDIT_TARGET_NAMES["chart-check"]);
    expect(chart).toContain("四柱干支");
    expect(chart).toContain("黄经");

    const shenshu = buildAuditSystemPrompt(emptyReport, SNAPSHOT, "shenshu-crossover");
    expect(shenshu).toContain(AUDIT_TARGET_NAMES["shenshu-crossover"]);
    expect(shenshu).toContain("太玄总数");
    expect(shenshu).toContain("更优解假设");

    const annual = buildAuditSystemPrompt(emptyReport, SNAPSHOT, "annual-audit");
    expect(annual).toContain(AUDIT_TARGET_NAMES["annual-audit"]);
    expect(annual).toContain("流年");
  });

  // R9 n3: 结构化判定协议 + 三步组织 + 标记块输出规范
  it("包含结构化判定协议、三步组织与检查项标记块", () => {
    const prompt = buildAuditSystemPrompt(emptyReport, SNAPSHOT, "general");
    expect(prompt).toContain("结构化判定协议");
    expect(prompt).toContain("矛盾项定位");
    expect(prompt).toContain("双方依据");
    expect(prompt).toContain("判定结论");
    expect(prompt).toContain("检查项清单");
    expect(prompt).toContain("分析→判定→检查");
    expect(prompt).toContain("【检查项 N】");
    expect(prompt).toContain("【判定 N】");
    expect(prompt).toContain("禁止用「可能有一定影响」「大致正确」「因人而异」等空泛表述敷衍");
  });

  it("三动作显式指令存在（区分分析/判定/检查）", () => {
    const prompt = buildAuditSystemPrompt(emptyReport, SNAPSHOT, "conflict-arbitration");
    expect(prompt).toContain("区分三类动作");
    expect(prompt).toContain("分析：先摆快照事实");
    expect(prompt).toContain("判定：对冲突/存疑项给出明确结论");
    expect(prompt).toContain("检查：列可执行检查项清单");
    expect(prompt).toContain("不可断");
  });

  it("STRUCTURED_JUDGMENT_PROTOCOL 为五段式完整协议", () => {
    expect(STRUCTURED_JUDGMENT_PROTOCOL).toContain("1. 矛盾项定位");
    expect(STRUCTURED_JUDGMENT_PROTOCOL).toContain("2. 双方依据");
    expect(STRUCTURED_JUDGMENT_PROTOCOL).toContain("3. 分析过程");
    expect(STRUCTURED_JUDGMENT_PROTOCOL).toContain("4. 判定结论");
    expect(STRUCTURED_JUDGMENT_PROTOCOL).toContain("5. 检查项清单");
    expect(STRUCTURED_JUDGMENT_PROTOCOL).toContain("置信度（0-100）");
  });
});

describe("buildAuditPromptFromMessage 便捷入口", () => {
  it("自动解析目标并组装快照", () => {
    const { prompt, target } = buildAuditPromptFromMessage(
      emptyReport,
      "帮我校验一下排盘",
    );
    expect(target).toBe("chart-check");
    expect(prompt).toContain("排盘参数校验");
    expect(prompt).toContain("注入级别");
  });
});

describe("buildAuditLocalReplyPrompt 离线降级", () => {
  it("包含离线审计模式标记与数据源", () => {
    const p = buildAuditLocalReplyPrompt(SNAPSHOT);
    expect(p).toContain("离线审计模式");
    expect(p).toContain(SNAPSHOT);
    expect(p).toContain("禁止编造");
    expect(p).toContain("仅供参考");
  });
});
