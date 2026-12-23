/**
 * B319 — 果老古籍接线死链修复对拍（guolao_classic_link.ts + qizheng_classic_link.ts）
 *
 * ★B319 实锤（死接线/崩溃双缺陷）：
 * 1. guolao_classic_link.extractGuolaoFeatures 旧仅产 4 类宫位/度主标签
 *    （命宫X/命度主X/命宫主X/身宫主X），而 GUOLAO_RULES 15 条 triggers
 *    （命主得地/恩星守命/月孛会月/日月并明/罗计守命/命身相生等）与之零交集
 *    ——探针全枚举（12 宫名×13 星名）0 条可计分证据，netAdjustment 恒 0，
 *    qizheng_year_score Phase C ±5 限幅接线永不生效（死代码）。
 *    guolao_passages.ts 注释明言 triggers 对应 qizheng_classic_link 的特征。
 *    修复：特征提取委托 extractQizhengFeatures（单一事实源）。
 * 2. qizheng_classic_link L118 features.push() 空推 undefined——凡分事主星
 *    （官/名以太阳为主等）守命之盘，evaluateClassicRules 对 undefined 调
 *    .includes 即 TypeError，整条证据链被 year_score try/catch 吞掉。
 *    修复：推入结构化标签「分事主星守命（X以Y为主）」。
 */
import { describe, it, expect } from "vitest";
import {
  evaluateGuolaoClassics,
  extractGuolaoFeatures,
} from "../../src/engine/qizheng/guolao_classic_link.ts";
import {
  evaluateQizhengClassics,
  extractQizhengFeatures,
} from "../../src/engine/qizheng/qizheng_classic_link.ts";
import type { AstroChart, StarPosition } from "../../src/engine/types.ts";

const star = (name: string, over: Partial<StarPosition> = {}): StarPosition => ({
  name, longitude: 60, speed: 1, isRetrograde: false,
  palaceIndex: 0, palaceName: "子", mansionName: "虚",
  mansionDegree: 5, mansionDegreeIn宿: 5, brightness: "明",
  branchPalace: "子",
  ...over,
});

/** 基础盘：木星命度主力量85（命主得地）、日月申宫并明、昼生 */
function mkChart(): AstroChart {
  return {
    name: "测试", gender: "male",
    date: { year: 1990, month: 5, day: 5, hour: 10, minute: 0 },
    location: { city: "北京", longitude: 116.4, latitude: 39.9 },
    stars: {
      "太阳": star("太阳", { palaceName: "申", branchPalace: "申", palaceIndex: 8 }),
      "太阴": star("太阴", { palaceName: "申", branchPalace: "申", palaceIndex: 8 }),
    },
    palaces: {},
    isDaytime: true,
    mingGongName: "命宫",
    mingDuRuler: "木星",
    shenDuRuler: "火星",
    starPowers: { "木星": { totalPower: 85 } as never },
    ennYongChouNan: { enStars: [], yongStars: [], chouStars: [], nanStars: [] },
  } as unknown as AstroChart;
}

describe("B319 死接线修复：guolao_classic_link 委托完整特征", () => {
  it("旧 4 类标签废弃：不再产「命宫X/命度主X」类死标签", () => {
    const feats = extractGuolaoFeatures(mkChart());
    expect(feats).not.toContain("命宫命宫");
    expect(feats.some(f => f.startsWith("命度主"))).toBe(false);
    expect(feats.some(f => f.startsWith("身宫主"))).toBe(false);
  });

  it("triggers 可命中：命主得地/日月并明/昼生日明/命身相生产出且计分", () => {
    const r = evaluateGuolaoClassics(mkChart());
    expect(r.features).toContain("命主得地");
    expect(r.features).toContain("日月并明");
    expect(r.features).toContain("昼生日明");
    expect(r.features).toContain("命身相生");
    const scored = r.evidences.filter(e => e.scoreDelta !== 0);
    expect(scored.length).toBeGreaterThanOrEqual(3);
    const ids = scored.map(e => e.passageId);
    expect(ids).toContain("gl_zg_003");   // 命主得地 +5
    expect(ids).toContain("gl_gj_001");   // 日月并明 +6
    expect(ids).toContain("gl_ry_002");   // 昼生日明 +4
    expect(r.netAdjustment).toBeGreaterThan(0);
  });

  it("与 evaluateQizhengClassics 结果一致（单一事实源）", () => {
    const a = evaluateGuolaoClassics(mkChart());
    const b = evaluateQizhengClassics(mkChart());
    expect(a.features).toEqual(b.features);
    expect(a.netAdjustment).toBe(b.netAdjustment);
  });

  it("难星守命负分路径（恩用仇难接线）", () => {
    const c = mkChart();
    (c as Record<string, unknown>).ennYongChouNan = {
      enStars: [], yongStars: [], chouStars: [], nanStars: ["火星"],
    };
    (c as Record<string, unknown>).stars = {
      "火星": star("火星", { palaceName: "命宫", branchPalace: "命宫" }),
    };
    const r = evaluateGuolaoClassics(c);
    expect(r.features).toContain("难星守命");
    const neg = r.evidences.find(e => e.passageId === "gl_en_004");
    expect(neg).toBeDefined();
    expect(neg!.scoreDelta).toBeLessThan(0);
    // 净分含负项：难星守命 -4×0.8(conf)×0.8(paraphrased)≈-2.6
    expect(neg!.scoreDelta).toBeCloseTo(-2.6, 1);
  });

  it("确定性：同盘两次评估结果一致", () => {
    const a = evaluateGuolaoClassics(mkChart());
    const b = evaluateGuolaoClassics(mkChart());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe("B319 空推 undefined 崩溃修复：分事主星守命路径", () => {
  it("太阳守命（官/名之主）→ 结构化标签而非 undefined（旧即 TypeError 吞链）", () => {
    const c = mkChart();
    (c as Record<string, unknown>).stars = {
      "太阳": star("太阳", { palaceName: "命宫", branchPalace: "命宫", derivedHouse: "命宫" }),
    };
    const feats = extractQizhengFeatures(c);
    expect(feats).toContain("分事主星守命（官以太阳为主）");
    // 完整链不抛异常
    expect(() => evaluateGuolaoClassics(c)).not.toThrow();
    const r = evaluateGuolaoClassics(c);
    expect(r.features.length).toBeGreaterThan(0);
  });

  it("太阴守命（财/身之主）→ 财事标签", () => {
    const c = mkChart();
    (c as Record<string, unknown>).stars = {
      "太阴": star("太阴", { palaceName: "命宫", branchPalace: "命宫", derivedHouse: "命宫" }),
    };
    const feats = extractQizhengFeatures(c);
    expect(feats).toContain("分事主星守命（财以太阴为主）");
  });

  it("分事主星不守命 → 不产标签", () => {
    const c = mkChart();
    (c as Record<string, unknown>).stars = {
      "太阳": star("太阳", { palaceName: "戌", branchPalace: "戌", palaceIndex: 10 }),
    };
    const feats = extractQizhengFeatures(c);
    expect(feats.some(f => f.startsWith("分事主星守命"))).toBe(false);
  });
});

describe("B319 year_score 接线生效（限幅后可用）", () => {
  it("netAdjustment 已含置信乘数链语义（paraphrased×0.8：并明4.1/昼生日明2.6）", () => {
    const r = evaluateGuolaoClassics(mkChart());
    // gl_gj_001 日月并明：6×0.85(conf)×0.8(paraphrased)=4.1（维度=格局）
    const gj = r.evidences.find(e => e.passageId === "gl_gj_001");
    expect(gj!.scoreDelta).toBeCloseTo(4.1, 1);
    expect(gj!.dimension).toBe("格局");
    // gl_ry_002 昼生日明：4×0.8×0.8=2.6（维度=日月）
    const ry = r.evidences.find(e => e.passageId === "gl_ry_002");
    expect(ry!.scoreDelta).toBeCloseTo(2.6, 1);
    expect(ry!.dimension).toBe("日月");
  });
});
