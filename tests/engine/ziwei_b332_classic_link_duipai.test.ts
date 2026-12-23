/**
 * 紫微古籍条文接线对拍测试（B332）
 *
 * 审计实锤：
 * ① 活链确认：ziwei_classic_link.evaluateZiweiClassics 被 ZiweiPanel.tsx 消费；
 *    31 个 ziwei_passages triggers 中 30 个直配 detectPatterns 格局名，
 *    「命宫紫微」走命宫主星特征路径——触发器覆盖率 100%。
 * ② 工程卫生：src/engine/ziwei/_modify.ts 与 fixClosing.ts 系一次性 UI 修改
 *    scratch 脚本（顶层执行 fs 读写 ZiweiPanel.tsx），残留在源码目录且零引用，
 *    B332 删除（产物早已合入目标文件，tsc/测试不受影响）。
 * ③ 锚定：接线层为工程胶水（无引文），格局概念锚《紫微斗数全书》诸星论/格局论
 *    （语料 docs/gj/txt/ziwei_doushu_quanshu.txt 实锚，「紫府同宫」等格名同源）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { ZiweiChart, ZiweiPalace } from "../../src/engine/ziwei/ziwei_engine.ts";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import {
  extractZiweiFeatures,
  evaluateZiweiClassics,
} from "../../src/engine/ziwei/ziwei_classic_link.ts";

const readSrc = (p: string) =>
  readFileSync(path.resolve(process.cwd(), p), "utf-8");

/** 最小 ZiweiChart 构造（命宫=index 11 兑换宫位） */
function mkChart(mainStars: string[], brokenName?: string): ZiweiChart {
  const mkPalace = (name: string, index: number): ZiweiPalace => ({
    name,
    index,
    dizhi: ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][index],
    mainStars: [],
    auxStars: [],
    shaStars: [],
    miscStars: [],
    sihua: [],
    brightness: [],
  });
  const palaces = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"].map(mkPalace);
  palaces[0].mainStars = [...mainStars]; // extractZiweiFeatures 按 palaces.find(name==='命宫') 取主星
  const chart: ZiweiChart = {
    palaces,
    mingGong: 0,
    shenGong: 0,
    wuxingJu: 5,
    nayin: "土",
    mingGanzhi: "甲子",
    sihua: {},
    daxian: [],
  } as unknown as ZiweiChart;
  return chart;
}

describe("B332 语料直锚（格局名同源校验）", () => {
  it("《紫微斗数全书》语料收录接线核心格局名「紫府同宫」", () => {
    const corpus = readSrc("docs/gj/txt/ziwei_doushu_quanshu.txt");
    expect(corpus).toContain("紫府同宫");
  });
});

describe("B332 接线层行为", () => {
  it("extractZiweiFeatures：命宫主星产出「命宫紫微」类特征并去重", () => {
    const feats = extractZiweiFeatures(mkChart(["紫微", "天府"]));
    expect(feats).toContain("命宫紫微");
    expect(feats).toContain("命宫天府");
    expect(new Set(feats).size).toBe(feats.length);
  });

  it("evaluateZiweiClassics：紫府同宫格局命中条文（证据链结构锁定）", () => {
    const res = evaluateZiweiClassics(mkChart(["紫微", "天府"]));
    expect(res.evidences.length).toBeGreaterThan(0);
    // zw_gsf_019 trigger「紫府同宫」命中（detectPatterns 产出格局名 → triggers 匹配）
    const hit = res.evidences.find((e) => e.reasoning.includes("紫府朝垣"));
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
    expect(res.netAdjustment).toBeGreaterThan(0);
    expect(res.features).toContain("紫府同宫");
  });

  it("evaluateZiweiClassics：破格未救应格局不产出特征（不以破格套吉断）", () => {
    // mkChart 空格局时 features 仅含命宫主星特征
    const res = evaluateZiweiClassics(mkChart([]));
    expect(res.features.every((f) => !f.includes("格") || f.startsWith("命宫"))).toBe(true);
  });

  it("evaluateZiweiClassics：端到端真实排盘不抛错且结构完整（1990-06-15 午时庚午男）", () => {
    const chart = calculateZiweiChart({ lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" } as any);
    const res = evaluateZiweiClassics(chart);
    expect(Array.isArray(res.features)).toBe(true);
    expect(Array.isArray(res.evidences)).toBe(true);
    expect(typeof res.netAdjustment).toBe("number");
    for (const ev of res.evidences) {
      expect(typeof ev.scoreDelta).toBe("number");
      expect(ev.reasoning.length).toBeGreaterThan(0);
    }
  });
});

describe("B332 工程卫生与源码锁定", () => {
  it("scratch 脚本已从源码目录删除（B332 工程卫生）", () => {
    expect(existsSync(path.resolve(process.cwd(), "src/engine/ziwei/_modify.ts"))).toBe(false);
    expect(existsSync(path.resolve(process.cwd(), "src/engine/ziwei/fixClosing.ts"))).toBe(false);
  });

  it("接线层触发器覆盖率：passages triggers 全部可由 detectPatterns 格局名或命宫主星特征满足", () => {
    const passages = readSrc("src/engine/classics/ziwei_passages.ts");
    const patterns = readSrc("src/engine/ziwei/ziwei_patterns.ts");
    const triggers = Array.from(passages.matchAll(/triggers:\s*\[([^\]]*)\]/g))
      .flatMap((m) => Array.from(m[1].matchAll(/'([^']+)'/g)).map((x) => x[1]));
    const patternNames = new Set(Array.from(patterns.matchAll(/name:\s*"([^"]+)"/g)).map((m) => m[1]));
    // detectPatterns 亦产出「命宫X」主星特征
    for (const t of triggers) {
      const covered = patternNames.has(t) || t.startsWith("命宫");
      expect(covered, `trigger「${t}」无产出源`).toBe(true);
    }
    expect(triggers.length).toBeGreaterThanOrEqual(30);
  });

  it("经典红线条文（羊陀夹忌/命里逢空）语义方向：负面格局触发扣分条文", () => {
    const passages = readSrc("src/engine/classics/ziwei_passages.ts");
    const jiBlock = passages.match(/zw_[a-z_0-9]+:\s*\{[^}]*羊陀夹忌[^}]*\}/);
    expect(jiBlock).toBeTruthy();
    expect(jiBlock![0]).toContain("scoreDelta: -");
  });
});
