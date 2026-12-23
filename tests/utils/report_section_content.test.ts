/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 报告章节正文构建器 · 去代码化 + 可视化校验（板块 2）
 * 断言：大定节全字段渲染且注入 SVG；铁板/邵子/皇极/结论评分条；
 *      pattern 置信度条；全报告零 JSON 代码夹杂（无 {" 或 ":{ 直出）。
 */

import { describe, it, expect, beforeAll } from "vitest";
import { buildSectionBlocks, __mlEventSections, type BuildBlocksInput } from "../../src/utils/report_section_content.ts";
import { svgScoreBar, svgRadar, svgPie, svgTimelineBars, svgConfidenceBar } from "../../src/utils/report_charts.ts";
import { runDading } from "../../src/engine/runners/dading_runner.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";
import type { ReportSectionDef } from "../../src/components/report/v2/section_registry.ts";
import type { FullXMSYReport } from "../../src/engine/types.ts";

function chart(year: string, month: string, day: string, hour: string): BaziChart {
  return {
    year: { ganzhi: year }, month: { ganzhi: month },
    day: { ganzhi: day }, hour: { ganzhi: hour },
  } as unknown as BaziChart;
}

function section(id: string, componentKey: string): ReportSectionDef {
  return { id, title: id, category: "mingli", componentKey, defaultEnabled: true, estimatedPages: 1 } as ReportSectionDef;
}

function build(report: FullXMSYReport, componentKey: string): string {
  const input: BuildBlocksInput = {
    sections: [section(componentKey, componentKey)],
    mingli: { report },
    yang: { data: null },
    yin: { data: null },
  };
  return buildSectionBlocks(input)[0].bodyHtml;
}

describe("报告图表原子", () => {
  it("五种图表均返回内联 SVG / HTML", () => {
    expect(svgScoreBar("分", 80)).toContain("<svg");
    expect(svgRadar([{ name: "a", score: 60 }, { name: "b", score: 70 }, { name: "c", score: 50 }])).toContain("<svg");
    expect(svgPie([{ name: "木", value: 2 }, { name: "火", value: 1 }])).toContain("<svg");
    expect(svgTimelineBars([{ label: "1", value: 2 }, { label: "2", value: -1 }])).toContain("<svg");
    expect(svgConfidenceBar(0.8)).toContain("%");
  });
});

describe("大定节全字段渲染 + 去代码化", () => {
  const dd = runDading(chart("甲子", "丙寅", "戊寅", "壬子"), new Date(1984, 0, 1), { gender: "男" }).dadingResult!;
  const report = { dadingResult: dd } as unknown as FullXMSYReport;
  const html = build(report, "numerology");

  it("渲染大定核心/九域/用忌神/混天/六亲多字段", () => {
    expect(html).toContain("元会运世四宫");
    expect(html).toContain("九域详批");
    expect(html).toContain("用神");
    expect(html).toContain("混天图");
    expect(html).toContain("六亲");
  });

  it("注入 SVG 可视化（五行环图/雷达/柱图）", () => {
    expect(html).toContain("<svg");
  });

  it("大定节不含 JSON 代码夹杂", () => {
    expect(html).not.toContain('{"');
    expect(html).not.toContain('":{');
    expect(html).not.toContain('":[');
  });
});

describe("命理各节可视化与去代码化", () => {
  const report = {
    tiebanResult: { taixuanTotal: 100, xiantianGua: "乾", houtianGua: "坤", bianYao: 3, score: 78, clauses: [], kinshipAnalysis: { 父母: { summary: "父母宫得力", evidence: ["条文甲"] } } },
    shaoziResult: { xiantianMingGua: { name: "离" }, score: 65, clauses: [] },
    huangjiResult: { natalGua: "震", annualGua: "巽", bianYao: 2, direction: "东", finalScore: 55 },
    activePatterns: [{ ruleName: "正官格", isPure: true, confidence: 0.82, scoreDelta: 8, evidence: "月令透干" }],
    synthesisScore: 72,
    rawScoreSummary: { baseScore: 60, totalDelta: 12, finalScore: 72 },
    synthesisJudgement: { conclusion: "命局中上" },
  } as unknown as FullXMSYReport;

  it("三大神数评分条注入", () => {
    expect(build(report, "numerology")).toContain("<svg");
  });

  it("格局节含置信度条且非 JSON", () => {
    const html = build(report, "pattern");
    expect(html).toContain("正官格");
    expect(html).not.toContain('{"');
  });

  it("六亲节结构化无 JSON 直出", () => {
    const html = build(report, "kinship");
    expect(html).toContain("父母");
    expect(html).toContain("父母宫得力");
    expect(html).not.toContain('{"');
  });

  it("结论节评分条注入且判语非 JSON", () => {
    const html = build(report, "conclusion");
    expect(html).toContain("<svg");
    expect(html).toContain("命局中上");
    expect(html).not.toContain('{"');
  });
});

describe("奇门/六爻报告节（P2-3 报告模式收尾）", () => {
  // B3420：events 段为动态加载（report_mingli_event_sections），模块图很重。
  // 全套件并行跑时（transform/import 争抢）首次 import 曾把单测顶过 30s 默认超时
  // （tests/components+tests/utils 全量 127 文件实测 1 例超时；单跑本文件 9.5s 通过）。
  // 预热挪到 beforeAll 并给足预算，把「编译成本」与「断言失败」区分开。
  beforeAll(async () => {
    __mlEventSections.warmup();
    await import("../../src/utils/report_mingli_event_sections.ts");
  }, 180_000);

  const qimenChart = {
    type: "hour", solarTerm: "小满", juNumber: 5, juType: "yang", yuanType: "中元",
    /**
     * B5280 —— 夹具必须**与引擎同形**：`arrangeRenPan/arrangeShenPan` 返回 tianPan 的**副本**，
     * 门在 `renPan`、神在 `shenPan`；把它们塞进 tianPan 会让「从 tianPan 取门/神」的错误实现假绿。
     * 这里刻意在 tianPan 放**错值**（door:'错门'/god:'错神'）做反向控制：谁再回退到 tianPan 就会红。
     */
    tianPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, tianPanStar: "天柱", tianPanQi: "丙", door: "错门", god: "错神" })),
    diPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, diPanQi: "戊" })),
    renPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, door: "开门" })),
    shenPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, god: "九天" })),
    kongWang: ["戌亥"], maXing: "申",
    xunShou: "甲午", zhiFu: "天柱", zhiShi: "伤门",
    yearGanZhi: "丙午", monthGanZhi: "癸巳", dayGanZhi: "甲申", hourGanZhi: "己巳",
  };
  const liuyaoChart = {
    method: "time", castTime: new Date(),
    upperTrigram: { name: "离" }, lowerTrigram: { name: "乾" },
    hexagram: { name: "火天大有" }, bianHexagram: { name: "火泽睽" },
    yaoLines: [
      { position: 0, yinYang: "yang", isDong: false, diZhi: "子", liuQin: "父母", liuShen: "青龙", isShiYao: false, isYingYao: false, isKongWang: false, isYuePo: false, isRiChong: false },
      { position: 1, yinYang: "yin", isDong: true, bianYinYang: "yang", diZhi: "寅", liuQin: "官鬼", liuShen: "朱雀", isShiYao: false, isYingYao: false, isKongWang: false, isYuePo: false, isRiChong: false },
      { position: 2, yinYang: "yang", isDong: false, diZhi: "辰", liuQin: "兄弟", liuShen: "勾陈", isShiYao: true, isYingYao: false, isKongWang: false, isYuePo: false, isRiChong: false },
      { position: 3, yinYang: "yin", isDong: false, diZhi: "酉", liuQin: "妻财", liuShen: "螣蛇", isShiYao: false, isYingYao: false, isKongWang: false, isYuePo: false, isRiChong: false },
      { position: 4, yinYang: "yang", isDong: false, diZhi: "亥", liuQin: "官鬼", liuShen: "白虎", isShiYao: false, isYingYao: false, isKongWang: false, isYuePo: false, isRiChong: false },
      { position: 5, yinYang: "yin", isDong: false, diZhi: "丑", liuQin: "子孙", liuShen: "玄武", isShiYao: false, isYingYao: true, isKongWang: false, isYuePo: false, isRiChong: false },
    ],
    shiYao: 2, yingYao: 5, guaGong: "乾", guaShen: "寅",
    monthBranch: "巳", dayBranch: "申", dayGan: "甲", summary: "火天大有，世爻持兄弟辰土。",
  };

  it("奇门节：九宫表含天盘星/门/神与值符值使，且非 JSON", () => {
    const report = { qimenChart } as unknown as FullXMSYReport;
    const html = build(report, "qimen");
    expect(html).toContain("奇门遁甲");
    expect(html).toContain("值符");
    expect(html).toContain("天柱");
    expect(html).toContain("开门");
    expect(html).toContain("九天");
    expect(html).toContain("戌亥");
    // B5280：门/神只许来自 renPan/shenPan —— tianPan 的「错门/错神」不许出现
    expect(html).not.toContain("错门");
    expect(html).not.toContain("错神");
    expect(html).not.toContain('{"');
  });

  it("六爻节：卦名/六亲/世应/动静明细，且非 JSON", () => {
    const report = { liuyaoChart } as unknown as FullXMSYReport;
    const html = build(report, "liuyao");
    expect(html).toContain("火天大有");
    expect(html).toContain("火泽睽");
    expect(html).toContain("世");
    expect(html).toContain("应");
    expect(html).toContain("官鬼");
    expect(html).toContain("动");
    expect(html).toContain("火天大有，世爻持兄弟辰土");
    expect(html).not.toContain('{"');
  });

  /**
   * B5281 —— 神煞章此前读 `natalEvidence[].label`，而该层元素是 `{ruleId, computedFacts, …}`（无 label）
   * ⇒ 导出「神煞体系」恒写「未生成」。这里用**真形** natalEvidence + 四柱 shensha 锁住新口径。
   */
  it("神煞节：从四柱 shensha 渲染，真形 natalEvidence 无 label 也不许「未生成」", () => {
    const report = {
      natalEvidence: [{ ruleId: "XMSY_VER_005", computedFacts: ["政曜入垣"], domain: "综合" }],
      baziChart: {
        year: { shensha: ["天乙贵人"] }, month: { shensha: ["文昌"] },
        day: { shensha: ["羊刃"] }, hour: { shensha: [] },
      },
      baziScoring: { shenshaScore: -8, shenshaInteractions: ["羊刃逢冲"] },
    } as unknown as FullXMSYReport;
    const html = build(report, "shensha");
    expect(html).toContain("天乙贵人");
    expect(html).toContain("文昌");
    expect(html).toContain("神煞评分：-8");
    expect(html).toContain("羊刃逢冲");
    expect(html).not.toContain("未生成");
  });

  /** B5281 —— 六亲章此前只读铁板 kinshipAnalysis；铁板缺失时整章「未生成」，而八字六亲深化有值。 */
  it("六亲节：铁板缺失时回落八字六亲深化", () => {
    const report = {
      liuqinDeepResult: {
        grandparent: { relative: "祖父", palace: "年柱", tenGod: "偏财", palaceStatus: "旺", starStatus: "透", dayunImpact: "", reading: "祖业可承", score: 80 },
        parent: { relative: "父母", palace: "月柱", tenGod: "正印", palaceStatus: "平", starStatus: "藏", dayunImpact: "", reading: "父母缘平", score: 60 },
        sibling: { relative: "兄弟", palace: "月柱", tenGod: "比肩", palaceStatus: "弱", starStatus: "无", dayunImpact: "", reading: "兄弟缘薄", score: 40 },
        spouse: { relative: "配偶", palace: "日支", tenGod: "正财", palaceStatus: "旺", starStatus: "透", dayunImpact: "", reading: "配偶助力", score: 75 },
        children: { relative: "子女", palace: "时柱", tenGod: "食神", palaceStatus: "平", starStatus: "藏", dayunImpact: "", reading: "子女缘可", score: 65 },
        overallScore: 64,
        summary: "六亲综合示例",
      },
    } as unknown as FullXMSYReport;
    const html = build(report, "kinship");
    expect(html).toContain("八字六亲深化");
    expect(html).toContain("六亲综合示例");
    expect(html).toContain("祖业可承");
    expect(html).not.toContain("未生成");
  });

  it("缺数据时渲染缺失占位而非抛错", () => {
    const report = {} as unknown as FullXMSYReport;
    expect(build(report, "qimen")).toContain("未生成");
    expect(build(report, "liuyao")).toContain("未生成");
  });

  it("events 节：mechTable 渲染机制链（含 verdict，无双重转义）", async () => {
    // B3006：events 段实现迁 report_mingli_event_sections（动态加载），先预热
    __mlEventSections.warmup();
    await import("../../src/utils/report_mingli_event_sections.ts");
    const report = {
      eventInference: [
        {
          year: 2026, age: 42, eventType: "MARRIAGE_FORMATION", title: "婚恋缔结",
          probability: 0.65, strength: 0.65, tier: "key", direction: "auspicious",
          explanation: "为何此年判为【关键】（含 & 符号与<标签>字符）",
          mechanism: { palace: "夫妻", palaceBranch: "未", natal: { score: 0.7, palaceStars: [], natalRuleCount: 3, rulerClashFree: true, summary: "格局 0.7" }, limit: { palace: "命宫", amplifier: 0.55, positiveHits: 1, negativeHits: 0, summary: "放大 0.55" }, annual: { polarity: 0.6, benStars: [], malStars: [], taiSui: false, ruleCount: 2, summary: "引动 0.6" }, verdict: "力量 = 0.5×格局0.70 + … = 0.65 ≥ 0.62 → 判为【关键】" },
        },
        { year: 2030, age: 46, eventType: "HEALTH_EVENT", title: "疾厄", probability: 0.55, strength: 0.55, tier: "manifestation", direction: "malefic", explanation: "引动说明", mechanism: undefined },
      ],
      meta: {},
    } as unknown as FullXMSYReport;
    const html = build(report, "events");
    expect(html).toContain("力量模型机制链");
    expect(html).toContain("判为【关键】");
    expect(html).toContain("引动说明");
    // 双重转义哨兵：& 不应变成 &amp;amp;
    expect(html).not.toContain("&amp;amp;");
    // 关键档排在引动档之前
    const keyIdx = html.indexOf("2026");
    const manIdx = html.indexOf("2030");
    expect(keyIdx).toBeGreaterThan(-1);
    expect(keyIdx).toBeLessThan(manIdx);
  });

  it("events 节：eventInference 为空数组时 mechTable 返回空串（不渲染空表）", async () => {
    __mlEventSections.warmup();
    await import("../../src/utils/report_mingli_event_sections.ts");
    const report = { eventInference: [], meta: {} } as unknown as FullXMSYReport;
    const html = build(report, "events");
    // 空 eventInference 不出机制链节
    expect(html).not.toContain("力量模型机制链");
  });
});
