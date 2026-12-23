/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 对话引擎审计接入单测
 * 覆盖：detectAuditIntent 关键词命中、buildSystemPrompt 审计分支、
 * generateSuggestions 审计委托、buildLocalReply 离线审计降级分支、
 * 咨询模式零回归。
 */

import { describe, it, expect } from "vitest";
import {
  buildLocalReply,
  buildSystemPrompt,
  detectAuditIntent,
  generateSuggestions,
} from "../../src/engine/ai_chat_engine.ts";
import type { ChatContext } from "../../src/engine/ai_chat_engine.ts";

function makeContext(overrides: Partial<ChatContext> = {}): ChatContext {
  return {
    birthInfo: { name: "张三", birthDate: "1990-06-15", gender: "男", birthPlace: "北京" },
    conversationHistory: [],
    ...overrides,
  };
}

const chartReport = {
  astrometricData: { bazi: { year: "庚午", month: "壬午", day: "甲子", hour: "丙寅" } },
  ziweiChart: { palaces: [], sihua: { lu: "", quan: "", ke: "", ji: "" } },
  baziScoring: { geJuName: "正官格", wangshuaiLevel: "偏强", wangshuaiScore: 72, xiElements: ["金"] },
} as any;

describe("detectAuditIntent 关键词检测", () => {
  it("命中审计意图关键词返回 true", () => {
    // 收窄后的关键词集：仅审计动作词/审计领域词
    for (const msg of [
      "请审计这次排盘结果",
      "帮我反推一下出生时辰",
      "大定、铁板、邵子是否同源",
      "哪个系统的结论更可信",
      "请做一次流年对照",
      "条文互验铁板和邵子",
      "检查排盘参数",
    ]) {
      expect(detectAuditIntent(msg), msg).toBe(true);
    }
  });

  it("咨询高频歧义词不误触发审计意图", () => {
    // 验证/矛盾/冲突/校验/核对/复核/神数/条文/时辰/算法 等属咨询高频词，
    // 已从审计意图关键词收窄移除（否则普通问答会被审计分支劫持，答非所问）
    for (const msg of [
      "检查八字与紫微是否有矛盾",
      "帮我校验四柱干支",
      "铁板神数的条文能互验吗",
      "最近很矛盾，要不要换工作",
      "我的时辰是不是算错了",
    ]) {
      expect(detectAuditIntent(msg), msg).toBe(false);
    }
  });

  it("普通咨询消息不命中审计意图", () => {
    for (const msg of ["今年事业运势如何？", "我的正缘何时出现？", "适合什么行业？"]) {
      expect(detectAuditIntent(msg), msg).toBe(false);
    }
  });
});

describe("buildSystemPrompt 审计分支", () => {
  it("auditMode=true 且带 report → 委托审计系统提示词", () => {
    const prompt = buildSystemPrompt(makeContext({ analysisResult: chartReport, auditMode: true }));
    expect(prompt).toContain("命理反向审计员");
    expect(prompt).toContain("【审计数据快照】");
    expect(prompt).toContain("输出规范");
    expect(prompt).toContain("禁止编造古籍条文");
    // 不包含咨询模式标识
    expect(prompt).not.toContain("AI命理顾问");
  });

  it("auditMode=false → 维持咨询模式提示词（零回归）", () => {
    const prompt = buildSystemPrompt(makeContext({ analysisResult: chartReport }));
    expect(prompt).toContain("AI命理顾问");
    expect(prompt).toContain("【用户命盘数据】");
    expect(prompt).not.toContain("命理反向审计员");
  });

  it("auditMode=true 但无 report → 不进入审计分支（避免空快照）", () => {
    const prompt = buildSystemPrompt(makeContext({ auditMode: true }));
    expect(prompt).toContain("AI命理顾问");
  });
});

describe("generateSuggestions 审计委托", () => {
  it("auditMode=true 且带 report → 返回审计推荐问题", () => {
    const s = generateSuggestions(makeContext({ analysisResult: chartReport, auditMode: true }));
    expect(s.length).toBeGreaterThan(0);
    expect(s[0]).toContain("审计");
  });

  it("auditMode=false → 维持咨询推荐（零回归）", () => {
    const s = generateSuggestions(makeContext({ analysisResult: chartReport }));
    expect(s.length).toBeGreaterThan(0);
    expect(s[0]).not.toContain("审计");
  });
});

describe("buildLocalReply 离线审计降级分支", () => {
  it("auditMode=true 且有 report → 返回结构化离线审计摘要", () => {
    const { reply, referencedSources } = buildLocalReply(
      "帮我校验排盘",
      makeContext({ analysisResult: chartReport, auditMode: true }),
    );
    expect(reply).toContain("离线审计模式");
    expect(reply).toContain("审计目标");
    expect(reply).toContain("涉及体系");
    expect(reply).toContain("关键审计线索");
    expect(referencedSources).toContain("子平八字");
    expect(referencedSources.length).toBeGreaterThan(0);
  });

  it("消息触发审计意图（未显式开 auditMode）→ 同样走审计分支", () => {
    const { reply } = buildLocalReply(
      "八字和紫微该取信哪个，帮我审计",
      makeContext({ analysisResult: chartReport }),
    );
    expect(reply).toContain("离线审计模式");
  });

  it("无 report → 维持原有离线提示（不崩）", () => {
    const { reply } = buildLocalReply("帮我校验排盘", makeContext({ auditMode: true }));
    expect(reply).toContain("还未排盘");
  });
});
