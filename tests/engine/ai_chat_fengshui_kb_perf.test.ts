/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * C2 集成测试：风水审计（fengshui-audit）+ 知识库上下文（knowledgeContext）+ 性能意图（perf）
 *
 * 覆盖：
 *  1. detectAuditTarget → fengshui-audit（关键词置顶防 chart-check 劫持）
 *  2. buildAuditSnapshotForTarget 快照含【风水盘】坐向/宅况/学派评分/条文证据
 *  3. buildAuditSystemPrompt 审计任务含「复核风水分析」（坐向/形理冲突/水法）
 *  4. serializeFengshuiFull 空值安全（无风水数据/仅 pending 降级）
 *  5. knowledgeContext 注入 buildSystemPrompt + buildLocalReply 尾部知识参考
 *  6. identifyKnowledgeLocal / buildKnowledgeContext 命中与未命中
 *  7. perf 意图检测 + buildLocalReply 降级/真实工件分支
 *  8. sendChatMessage SSE 请求体完整性（mock fetch）
 */

import { describe, it, expect } from "vitest";
import {
  buildLocalReply,
  buildSystemPrompt,
  detectAuditIntent,
  detectChatIntent,
  sendChatMessage,
} from "../../src/engine/ai_chat_engine.ts";
import type { ChatContext } from "../../src/engine/ai_chat_engine.ts";
import {
  buildAuditSnapshotForTarget,
  buildAuditSystemPrompt,
  detectAuditTarget,
} from "../../src/engine/ai_audit/index.ts";
import { serializeFengshuiFull } from "../../src/engine/ai_audit/audit_serializers.ts";
import {
  buildKnowledgeContext,
  identifyKnowledgeLocal,
} from "../../src/services/knowledge_identify.ts";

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

/** 风水报告 fixture：坐北朝南 + 玄空 78 分 + 条文证据 + 古籍引用 */
const fengshuiReport = {
  ...chartReport,
  fengshuiResult: {
    yangReport: {
      type: "yang",
      timestamp: "2026-08-07T00:00:00.000Z",
      input: {
        sitting: "北",
        facing: "南",
        sittingDegree: 352.5,
        floor: 6,
        floorCount: 18,
        moveInYear: 2015,
        ownerBirthYear: 1990,
        environFeatures: ["水口在乾", "门前路冲"],
        buildingDescription: "高层住宅，南北通透，客餐厅一体",
        surroundingDescription: "小区东侧有河道自西北向东南流过",
      },
      results: [
        {
          schoolName: "玄空飞星",
          score: 78,
          auspicious: ["旺山旺向"],
          inauspicious: ["双星会向"],
          recommendations: ["财位宜净"],
        },
        { schoolName: "八宅", score: 65, auspicious: ["延年位宜居"], inauspicious: [], recommendations: [] },
      ],
      overallScore: 76,
      passageScoreAdjustment: 2,
      passageEvidence: [
        { passageId: "fs-001", source: "沈氏玄空学", scoreDelta: 2, dimension: "立向" },
        { passageId: "fs-002", source: "地理辨正", scoreDelta: -1, dimension: "水法" },
      ],
      ancientReferences: ["沈氏玄空学", "地理辨正"],
      sourceVerification: "systematic_extrapolation",
    },
    timing: 123,
  },
} as any;

describe("C2 fengshui-audit 目标解析", () => {
  it("风水关键词消息 → fengshui-audit（不被 chart-check 劫持）", () => {
    for (const msg of [
      "请审计这套房子的风水，坐北朝南",
      "帮我看看立向和水口是否合理",
      "阳宅飞星盘复核一下门位",
      "检查一下气场模拟结论和峦头是否矛盾",
    ]) {
      expect(detectAuditTarget(msg), msg).toBe("fengshui-audit");
    }
  });

  it("坐向/水口类词不落入 chart-check 或 conclusion-audit", () => {
    // 置顶关键词表优先匹配：即便消息同时含「盘对」也不应被 chart-check 抢走
    expect(detectAuditTarget("这个盘对不对？水口在乾门在巽")).toBe("fengshui-audit");
    expect(detectAuditTarget("飞星落宫对不对")).toBe("fengshui-audit");
  });
});

describe("C2 fengshui-audit 快照结构与提示词", () => {
  it("快照含【风水盘】坐向/宅况/学派评分/条文证据，序列化器仅 fengshui", () => {
    const { snapshot, policy } = buildAuditSnapshotForTarget(fengshuiReport, "fengshui-audit");
    expect(policy.serializers).toEqual(["fengshui"]);
    expect(policy.level).toBe("L2");
    expect(snapshot).toContain("【风水盘】");
    expect(snapshot).toContain("坐北（352.5°）朝南");
    expect(snapshot).toContain("楼层6，总层18，入宅2015年，宅主生年1990");
    expect(snapshot).toContain("形家外环境特征：水口在乾、门前路冲");
    expect(snapshot).toContain("玄空飞星：78.0分");
    expect(snapshot).toContain("综合评分：76.0/100");
    expect(snapshot).toContain("沈氏玄空学");
    expect(snapshot).toContain("fs-001");
    // 其他体系不注入（token 控制 R-C2）
    expect(snapshot).not.toContain("【八字排盘】");
  });

  it("审计任务指令含坐向/形理冲突/水法复核", () => {
    const { snapshot } = buildAuditSnapshotForTarget(fengshuiReport, "fengshui-audit");
    const prompt = buildAuditSystemPrompt(fengshuiReport, snapshot, "fengshui-audit");
    expect(prompt).toContain("复核风水分析");
    expect(prompt).toContain("坐向/立向合理性");
    expect(prompt).toContain("形理冲突");
    expect(prompt).toContain("水法");
    expect(prompt).toContain("不得引用快照之外的古籍条文");
  });

  it("无风水数据 → 【风水盘】数据缺失；仅 pending → 降级提示", () => {
    expect(serializeFengshuiFull({} as any)).toBe("【风水盘】数据缺失");
    const pending = serializeFengshuiFull({
      fengshuiResult: { yinPending: true, yangError: "缺少坐向输入" },
    } as any);
    expect(pending).toContain("pending");
    expect(pending).toContain("阳宅错误");
  });
});

describe("C2 knowledgeContext 知识库上下文", () => {
  it("buildSystemPrompt 注入【知识库上下文】段", () => {
    const prompt = buildSystemPrompt(
      makeContext({
        analysisResult: chartReport,
        knowledgeContext: "以下为内置知识库命中条目：\n· 十神：……",
      }),
    );
    expect(prompt).toContain("【知识库上下文】");
    expect(prompt).toContain("十神");
  });

  it("未注入 knowledgeContext 时不出现该段（提示词体积不变）", () => {
    const prompt = buildSystemPrompt(makeContext({ analysisResult: chartReport }));
    expect(prompt).not.toContain("【知识库上下文】");
  });

  it("buildLocalReply 尾部附加知识库参考并计入引用来源", () => {
    const { reply, referencedSources } = buildLocalReply(
      "我喜用神是什么？",
      makeContext({ analysisResult: chartReport, knowledgeContext: "知识摘要文本" }),
    );
    expect(reply).toContain("【知识库参考】");
    expect(referencedSources).toContain("内置知识库");
  });

  it("identifyKnowledgeLocal 命中与排序；buildKnowledgeContext 未命中返回 undefined", () => {
    const matches = identifyKnowledgeLocal("我的十神和喜用神怎么看");
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].entry.id).toBe("shishen");
    expect(matches[0].confidence).toBeGreaterThan(0);

    const ctx = buildKnowledgeContext("我的十神与化忌落宫");
    expect(ctx).toContain("十神");
    expect(ctx).toContain("内置知识库命中条目");

    expect(buildKnowledgeContext("今天天气不错")).toBeUndefined();
    expect(buildKnowledgeContext("")).toBeUndefined();
  });
});

describe("C2 perf 性能意图", () => {
  it("detectChatIntent 命中 perf 关键词", () => {
    for (const msg of ["为什么构建这么慢", "打包体积太大了", "页面卡顿 fps 低", "加载速度优化"]) {
      expect(detectChatIntent(msg), msg).toBe("perf");
    }
  });

  it("buildLocalReply perf 分支返回性能分析（真实工件或降级提示）", () => {
    const { reply, referencedSources } = buildLocalReply(
      "打包体积为什么这么大",
      makeContext({ analysisResult: chartReport }),
    );
    expect(reply).toMatch(/【构建性能分析】|【性能分析】/);
    expect(referencedSources).toContain("构建性能");
  });

  it("性能问题不触发审计意图", () => {
    expect(detectAuditIntent("打包体积怎么优化")).toBe(false);
  });
});

describe("C2 sendChatMessage SSE 请求体（mock fetch）", () => {
  it("请求体含 message 与 context，POST /api/chat", async () => {
    const calls: any[] = [];
    (globalThis as any).fetch = async (url: string, init: any) => {
      calls.push({ url, init });
      return {
        ok: true,
        json: async () => ({ reply: "您好", suggestions: [], referencedSources: [] }),
      };
    };
    try {
      const res = await sendChatMessage({
        message: "今年财运如何",
        context: makeContext({ analysisResult: chartReport }),
      });
      expect(res.reply).toBe("您好");
      expect(calls.length).toBe(1);
      expect(calls[0].url).toBe("/api/chat");
      const body = JSON.parse(calls[0].init.body);
      expect(body.message).toBe("今年财运如何");
      expect(body.context.birthInfo.name).toBe("张三");
    } finally {
      delete (globalThis as any).fetch;
    }
  });
});
