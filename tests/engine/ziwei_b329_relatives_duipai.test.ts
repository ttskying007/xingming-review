/**
 * 紫微六亲推断模块对拍测试（B329 实锤修复+结构锁定）
 *
 * ★B329 勘误实锤：analyzeRelativePalace 空宫判定数组误用繁体「天機」
 * （引擎星名全简体），导致天机单星坐宫永不触发「弱势单星视同空宫」
 * 降分（base 50 而非 35）。已改简体并锁数值差。
 *
 * 语料锚：空宫降分概念对应《紫微斗数全书》「命无正曜，夭折孤贫」
 * （ziwei_doushu_quanshu.txt 实锚）；评分权重为自研 developer_note 口径。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { analyzeZiweiRelatives } from "../../src/engine/ziwei/ziwei_relatives.ts";
import type { ZiweiChart, ZiweiPalace } from "../../src/engine/ziwei/ziwei_engine.ts";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

// ── 语料直锚 ──
describe("B329 语料直锚", () => {
  it("《紫微斗数全书》「命无正曜，夭折孤贫」实锚", () => {
    const corpus = readFileSync(
      path.resolve(process.cwd(), "docs/gj/txt/ziwei_doushu_quanshu.txt"),
      "utf-8",
    );
    expect(corpus).toContain("命无正曜，夭折孤贫");
  });
});

// ── 繁简 Bug 修复锁定 ──
describe("B329 实锤：天机单星视同空宫降分（繁简修复）", () => {
  const mkPalace = (
    index: number, name: string,
    mainStars: string[] = [], auxStars: string[] = [], shaStars: string[] = [],
  ): ZiweiPalace => ({
    index, name,
    dizhi: ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][index],
    mainStars, auxStars, shaStars, miscStars: [], sihua: [], brightness: mainStars.length ? "庙" : "空宫",
  });

  const mkChart = (fuMuMain: string[]): ZiweiChart => {
    const palaces: ZiweiPalace[] = [];
    const names = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
    for (let i = 0; i < 12; i++) {
      palaces.push(mkPalace(i, names[i], i === 11 ? fuMuMain : ["紫微"]));
    }
    return {
      mingGong: 0, shenGong: 0, wuxingJu: 5, nayin: "戊子", mingGanzhi: "戊子",
      palaces,
      sihua: { lu: "贪狼", quan: "巨门", ke: "天梁", ji: "文曲" },
      daxian: [],
    } as unknown as ZiweiChart;
  };

  it("简体「天机」单星 → 弱势宫 base 35（修复后触发）", () => {
    const r = analyzeZiweiRelatives(mkChart(["天机"]));
    // 天机在戌(index 11) BRIGHTNESS=平=5 → 35+5=40（旧 Bug 下为 50+5=55）
    expect(r.father.score).toBe(40);
  });

  it("繁体「天機」单星 → 不触发弱势分支（旧 Bug 行为对照，繁体星名不在引擎体系）", () => {
    const r = analyzeZiweiRelatives(mkChart(["天機"]));
    // 非弱势 base 50；繁体不在 BRIGHTNESS_TABLE → 亮度分 0
    expect(r.father.score).toBe(50);
  });

  it("简体「天同」单星 → 弱势宫 base 35", () => {
    const r = analyzeZiweiRelatives(mkChart(["天同"]));
    expect(r.father.score).toBeLessThan(80); // base 35 档（亮度分依表）
  });

  it("双主星 → 正常 base 50", () => {
    const r = analyzeZiweiRelatives(mkChart(["天机", "天梁"]));
    // 双星非弱势：50 + 首主星天机@11平=5 → 55
    expect(r.father.score).toBe(55);
  });

  it("源码逻辑不再含繁体数组字面量", () => {
    const src = readFileSync(
      path.resolve(process.cwd(), "src/engine/ziwei/ziwei_relatives.ts"),
      "utf-8",
    );
    expect(src).not.toContain("['天機'");
    expect(src).toContain("B329 修复");
  });
});

// ── 机制行为（自研权重锁定，developer_note） ──
describe("B329 机制行为锁定", () => {
  const mkPalace = (
    index: number, name: string,
    mainStars: string[] = [], auxStars: string[] = [], shaStars: string[] = [], sihua: string[] = [],
  ): ZiweiPalace => ({
    index, name,
    dizhi: ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][index],
    mainStars, auxStars, shaStars, miscStars: [], sihua, brightness: mainStars.length ? "庙" : "空宫",
  });

  const mkChart = (opts: {
    fuMu?: { main?: string[]; aux?: string[]; sha?: string[]; sihua?: string[] };
    qinQi?: { main?: string[]; sha?: string[] };
    nei?: { sha?: string[] }; // 父母宫邻宫（福德/交友）煞
  }): ZiweiChart => {
    const names = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
    const palaces: ZiweiPalace[] = names.map((n, i) =>
      mkPalace(i, n, ["紫微"],
        i === 10 ? (opts.nei?.sha?.length ? [] : ["左辅"]) : [],
        i === 10 ? (opts.nei?.sha ?? []) : [],
      ));
    palaces[11] = mkPalace(11, "父母", opts.fuMu?.main ?? ["天府"], opts.fuMu?.aux ?? [], opts.fuMu?.sha ?? [], opts.fuMu?.sihua ?? []);
    palaces[2] = mkPalace(2, "夫妻", opts.qinQi?.main ?? ["太阳"], [], opts.qinQi?.sha ?? []);
    return {
      mingGong: 0, shenGong: 0, wuxingJu: 5, nayin: "戊子", mingGanzhi: "戊子",
      palaces,
      sihua: { lu: "贪狼", quan: "巨门", ke: "天梁", ji: "文曲" },
      daxian: [],
    } as unknown as ZiweiChart;
  };

  it("太阴母宫加成：mother.score = father.score + 15（同宫分析）", () => {
    const r = analyzeZiweiRelatives(mkChart({ fuMu: { main: ["天府", "太阴"] } }));
    // 天府@11=得=18 → father=50+18=68；mother=68+15=83
    expect(r.father.score).toBe(68);
    expect(r.mother.score).toBe(83);
    expect(r.mother.analysis).toContain("太阴星入宫增吉");
  });

  it("太阴非主星时不加成", () => {
    const r = analyzeZiweiRelatives(mkChart({ fuMu: { main: ["武曲"] } }));
    expect(r.mother.score).toBe(r.father.score);
  });

  it("煞星夹照：福德/交友邻宫双煞 → 夹照描述与扣分", () => {
    const clean = analyzeZiweiRelatives(mkChart({}));
    const jia = analyzeZiweiRelatives(mkChart({ nei: { sha: ["擎羊"] } }));
    expect(jia.father.analysis).toContain("照");
    expect(jia.father.score).toBeLessThan(clean.father.score);
  });

  it("四化飞入：化忌入父母宫 → 分析含不顺提示", () => {
    const r = analyzeZiweiRelatives(mkChart({ fuMu: { main: ["天府"], sihua: ["化忌"] } }));
    expect(r.father.analysis).toContain("化忌");
    expect(r.father.analysis).toContain("不顺");
  });

  it("夫妻宫煞星 → 配偶分低于吉星配置", () => {
    const good = analyzeZiweiRelatives(mkChart({ qinQi: { main: ["太阳"], sha: [] } }));
    const bad = analyzeZiweiRelatives(mkChart({ qinQi: { main: ["太阳"], sha: ["擎羊", "陀罗", "火星"] } }));
    expect(bad.spouse.score).toBeLessThan(good.spouse.score);
    expect(bad.spouse.analysis).toContain("煞");
  });

  it("五亲结构齐全：palace 指向正确宫位", () => {
    const r = analyzeZiweiRelatives(mkChart({}));
    for (const k of ["father", "mother", "spouse", "children", "siblings"] as const) {
      expect(r[k]).toBeDefined();
      expect(typeof r[k].score).toBe("number");
      expect(r[k].score).toBeGreaterThanOrEqual(-100);
      expect(r[k].score).toBeLessThanOrEqual(100);
      expect(r[k].analysis).toBeTruthy();
    }
    expect(r.father.palace).toBe(11); // 父母
    expect(r.spouse.palace).toBe(2);  // 夫妻
  });

  it("端到端：真实排盘（1990-06-15 午时 庚午男）不抛异常且五亲齐全", () => {
    const chart = calculateZiweiChart({ lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" } as any);
    const r = analyzeZiweiRelatives(chart as any);
    expect(Object.keys(r).sort()).toEqual(["children", "father", "mother", "siblings", "spouse"]);
    for (const k of ["father", "mother", "spouse", "children", "siblings"] as const) {
      expect(r[k].mainStar).toBeTruthy();
      expect(r[k].analysis.length).toBeGreaterThan(10);
    }
  });
});
