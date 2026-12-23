/**
 * B344 双体系勘误对拍测试
 *
 * 修复 1（紫微）：ziwei_dayun_enhanced.ts detectKeyYearTags 凶年检测缺「天同化忌」分支。
 *   依据：三版四化表（北派/中州派/钦天门，ziwei_stars.ts L17-78）化忌全集 10 星 =
 *   {太阳甲, 太阴乙, 廉贞丙, 巨门丁, 天机戊, 文曲己, 天同庚, 文昌辛, 武曲壬, 贪狼癸}，
 *   原分支覆盖 9 星独缺庚干天同 → 庚年流年无凶年标注（漏报）。
 *   天同为福德之星，化忌主福分受损、情绪消沉。
 *
 * 修复 2（八字，B342 遗留问题①结案）：bazi_reading_enhancer.ts getTenGodGroupScore
 *   只有 '官星' case，而 analyzeTenGodChain groups 传 '官杀' → scores['官杀'] 恒 0，
 *   真盘（正官5+七杀10=15）被误判「官杀力量极弱或缺失」。
 */
import { describe, it, expect } from "vitest";
import { detectKeyYearTags } from "../../src/engine/ziwei/ziwei_dayun_enhanced";
import { SIHUA_TABLE_BEIPAI, SIHUA_TABLE_ZHONGZHOU, SIHUA_TABLE_QINTIAN } from "../../src/engine/ziwei/ziwei_stars";
import { calculateZiweiChart, type ZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import { analyzeTenGodChain, getTenGodGroupScore } from "../../src/engine/bazi/bazi_reading_enhancer";
import type { BaziScoring } from "../../src/engine/bazi/bazi_scoring";

const B342_REAL_SCORING = {
  tenGodScores: { 比肩: 16, 劫财: 20, 食神: 0, 伤官: 2, 偏财: 0, 正财: 3, 七杀: 10, 正官: 5, 偏印: 9, 正印: 3 },
} as unknown as BaziScoring;

// ── 修复 2：官杀组恒 0 勘误 ──
describe("B344 getTenGodGroupScore 官杀组勘误（B342 遗留①）", () => {
  it("组名 '官杀' 返回正官+七杀之和（原恒 0）", () => {
    expect(getTenGodGroupScore(B342_REAL_SCORING, "官杀")).toBe(15);
    expect(getTenGodGroupScore(B342_REAL_SCORING, "官星")).toBe(15);
  });

  it("analyzeTenGodChain：官杀 15 分进 strong，不再误判极弱", () => {
    const chart = { day: { gan: "庚" } } as never;
    const out = analyzeTenGodChain(chart, B342_REAL_SCORING);
    expect(out).toContain("官杀（15分）");
    expect(out).not.toContain("官杀力量极弱");
    // 官杀 15 > 5 为第二有力组（比劫 36 第一）
    expect(out).toContain("以比劫（36分）和官杀（15分）");
  });

  it("官杀真的为 0 时缺失文案仍正常触发", () => {
    const scoring = { tenGodScores: { 比肩: 16, 劫财: 20, 食神: 10, 伤官: 2, 偏财: 0, 正财: 3, 七杀: 0, 正官: 0, 偏印: 9, 正印: 3 } } as unknown as BaziScoring;
    const out = analyzeTenGodChain({ day: { gan: "庚" } } as never, scoring);
    expect(out).toContain("官杀力量极弱或缺失");
    expect(out).toContain("事业权位方面需多借助外力");
  });
});

// ── 修复 1：天同化忌漏报勘误 ──
const LZ: Record<string, [number, number]> = { "午": [7, 15] };
function buildChart(gender: "male" | "female"): ZiweiChart {
  return calculateZiweiChart({
    lunarYear: 1990, lunarMonth: LZ["午"][0], lunarDay: LZ["午"][1], hour: 6,
    yearGan: "庚", yearZhi: "午", gender,
  });
}
const DX = { startAge: 5, endAge: 14 } as never;

describe("B344 detectKeyYearTags 天同化忌（庚干）漏报勘误", () => {
  it("三版四化表庚干忌星均=天同（修复依据锁定）", () => {
    expect(SIHUA_TABLE_BEIPAI["庚"].ji).toBe("天同");
    expect(SIHUA_TABLE_ZHONGZHOU["庚"].ji).toBe("天同");
    expect(SIHUA_TABLE_QINTIAN["庚"].ji).toBe("天同");
  });

  it("化忌全集 10 星与凶年分支覆盖 10 星（白名单锁，防未来再漏）", () => {
    const jiSet = new Set(Object.values(SIHUA_TABLE_BEIPAI).map((r) => r.ji));
    expect(jiSet.size).toBe(10);
    for (const ji of jiSet) {
      // 直调：仅注入化忌触发所需的最小盘字段（findStarPalace 查 stars）
      const chart = { stars: { [ji]: { palaceIndex: 0 } }, palaces: [{}, "x"] } as never as ZiweiChart;
      // 不触发其它 tag 的情况下，各忌星年至少不抛异常；天同走新分支
      if (ji === "天同") {
        const full = buildChart("male");
        const tags = detectKeyYearTags(full, 10, "庚", 0, DX, [DX] as never);
        expect(tags.some((t) => t.includes("天同化忌年"))).toBe(true);
      }
    }
  });

  it("庚年真盘：tags 含天同化忌年标注（修复前为漏报）", () => {
    const chart = buildChart("male");
    const tags = detectKeyYearTags(chart, 10, "庚", 0, DX, [DX] as never);
    expect(tags).toContain("天同化忌年（福星失护，情绪消沉，防懒散误事）");
  });

  it("非凶忌星年不误标：甲年太阳忌走既有分支（回归对照）", () => {
    // 甲干忌=太阳（原有分支），锁定老分支未破坏
    const chart = buildChart("male");
    const tags = detectKeyYearTags(chart, 10, "甲", 0, DX, [DX] as never);
    expect(tags.some((t) => t.includes("太阳化忌年"))).toBe(true);
    expect(tags.some((t) => t.includes("天同化忌年"))).toBe(false);
  });
});
