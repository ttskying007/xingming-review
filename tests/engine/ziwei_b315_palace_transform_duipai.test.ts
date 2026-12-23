/**
 * B315 — 紫微飞星·宫位转换法对拍测试（ziwei_palace_transform.ts，322 行零专属测试）
 *
 * 权威基准：紫微斗数十二宫逆布（《全书》第二十一「男女俱从逆转」，B229 勘误
 * 已落 palaceNameToChartIndex）；飞星派太极点转换惯例：新命宫 = 太极点，
 * 新兄弟宫 = 太极点地支逆退一宫 = 原宫序 (taijiNameIdx + 1) % 12。
 *
 * B315 校勘：
 * 1. 头注释示例勘误：旧文「以财帛宫为太极点→原命宫变成财帛的兄弟宫」——
 *    按逆布数学，财帛的兄弟宫 = 原疾厄宫（地支逆退一宫）；原命宫在财帛
 *    太极下实为「财帛的交友宫」（原宫序 0 → 新序 8）。实现正确，注释错。
 * 2. 飞星派含义锚点验证：财帛的兄弟宫=理财能力/资金流动性（兄弟为财库）、
 *    官禄的父母宫=上司领导（父母为文书宫在官禄语境为权贵）等与实现一致。
 *
 * 结构断言：12×12 宫位一一对应、逆布方向、原始索引回查、默认文案兜底。
 */
import { describe, it, expect } from "vitest";
import {
  transformPalace,
  analyzeAllTransforms,
  analyzeKeyTransforms,
  getTransformedMeaning,
  getTransformSummary,
} from "../../src/engine/ziwei/ziwei_palace_transform.ts";
import type { ZiweiChart, ZiweiPalace } from "../../src/engine/ziwei/ziwei_engine.ts";

/** 造盘：命宫在地支 index mingIdx（0=子…11=亥），宫位数组按地支序排列 */
function mkChart(mingIdx: number): ZiweiChart {
  const ORDER = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
  const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const palaces: ZiweiPalace[] = [];
  for (let k = 0; k < 12; k++) {
    const chartIdx = (mingIdx - k + 12) % 12; // 逆布
    palaces[chartIdx] = {
      name: ORDER[k],
      index: chartIdx,
      branch: BRANCHES[chartIdx],
      mainStars: [`主星${k}`],
      auxStars: [],
      shaStars: [],
      brightness: "庙",
    } as unknown as ZiweiPalace;
  }
  return { palaces, mingGong: mingIdx } as unknown as ZiweiChart;
}

describe("B315 太极点宫序数学（逆布方向）", () => {
  it("财帛为太极：新兄弟宫 = 原疾厄宫（地支逆退一宫）", () => {
    const r = transformPalace(mkChart(2), "财帛"); // 命宫寅
    const xiong = r.transformedPalaces[1];
    expect(xiong.palaceName).toBe("财帛的兄弟");
    expect(xiong.originalName).toBe("疾厄");
  });

  it("回归头注示例：原命宫在财帛太极下 = 财帛的官禄宫（非兄弟宫）", () => {
    const r = transformPalace(mkChart(2), "财帛");
    const mingYuan = r.transformedPalaces.find(p => p.originalName === "命宫");
    expect(mingYuan).toBeDefined();
    expect(mingYuan!.palaceName).toBe("财帛的官禄");
  });

  it("官禄为太极：新父母宫 = 原交友宫（(8+11)%12=7=交友，地支逆退一宫）", () => {
    // 官禄序=8，新父母序 i=11 → orig=(8+11)%12=7=交友
    const r = transformPalace(mkChart(2), "官禄");
    const fuMu = r.transformedPalaces[11];
    expect(fuMu.palaceName).toBe("官禄的父母");
    expect(fuMu.originalName).toBe("交友");
  });

  it("太极点自身 = 新命宫（i=0 → orig=taiji）", () => {
    const r = transformPalace(mkChart(2), "夫妻");
    expect(r.transformedPalaces[0].palaceName).toBe("夫妻的命宫（新太极点）");
    expect(r.transformedPalaces[0].originalName).toBe("夫妻");
  });

  it("命宫太极 = 本命原样回环（i=k → orig=PALACE_NAMES[k]）", () => {
    const r = transformPalace(mkChart(5), "命宫");
    const ORDER = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
    r.transformedPalaces.forEach((p, i) => expect(p.originalName).toBe(ORDER[i]));
  });

  it("12 太极 × 12 宫 = 144 全覆盖且无重复原始宫", () => {
    const all = analyzeAllTransforms(mkChart(2));
    expect(all).toHaveLength(12);
    for (const r of all) {
      expect(r.transformedPalaces).toHaveLength(12);
      const origs = new Set(r.transformedPalaces.map(p => p.originalName));
      expect(origs.size).toBe(12);
    }
  });
});

describe("B315 原始索引回查与逆布一致性", () => {
  it("originalIndex 与命盘 palaces[name].index 一致（逆布校验）", () => {
    const chart = mkChart(2); // 命宫寅 → 兄弟丑(1)、父母卯(3)
    const r = transformPalace(chart, "财帛");
    for (const p of r.transformedPalaces) {
      const pal = chart.palaces.find(x => x.name === p.originalName);
      expect(p.originalIndex).toBe(pal!.index);
    }
    // 兄弟宫地支应低于命宫（逆布：寅命丑兄）
    const xiong = chart.palaces.find(x => x.name === "兄弟")!;
    expect(xiong.index).toBe((2 - 1 + 12) % 12);
  });
});

describe("B315 含义文本与兜底", () => {
  it("五大已定义太极点用专属文案（财帛的兄弟=理财/资金流动性）", () => {
    const m = getTransformedMeaning(mkChart(2), "财帛", "疾厄");
    expect(m).toContain("理财能力");
    expect(m).toContain("资金流动性");
  });

  it("未定义太极点走默认文案（如田宅的子女）", () => {
    const m = getTransformedMeaning(mkChart(2), "田宅", "子女");
    expect(m).toContain("以田宅为太极点");
  });

  it("analyzeKeyTransforms = 命/财/官/夫妻/疾厄 五宫", () => {
    const r = analyzeKeyTransforms(mkChart(2));
    expect(r.map(x => x.newTaiJi)).toEqual(["命宫", "财帛", "官禄", "夫妻", "疾厄"]);
  });

  it("星曜描述注入（主星+亮度）与摘要生成", () => {
    const r = transformPalace(mkChart(2), "官禄");
    const taiji = r.transformedPalaces[0];
    expect(taiji.stars).toEqual(["主星8"]);
    expect(taiji.analysis).toContain("主星8");
    const summary = getTransformSummary(r);
    expect(summary.length).toBeGreaterThan(0);
  });

  it("确定性输出", () => {
    const a = transformPalace(mkChart(2), "财帛");
    const b = transformPalace(mkChart(2), "财帛");
    expect(a).toEqual(b);
  });
});
