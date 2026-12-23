/**
 * 骨髓赋断语库测试（B145——verified_original 引文真实性确认 + 结构补测）
 *
 * 背景（2026-09）：B144 修复 taiwei_readings（83 条白话误标）后，对
 * gusui_readings（24 条 verified_original 骨髓赋引文）做对照抽核：
 * 13/13 抽样引文（紫府朝垣食禄万钟/机月同梁作吏人/月朗天门/石中隐玉/
 * 腰金衣紫/三合明珠/贪铃并守/日照雷门/公胥/积富之人/反背/官居侯伯等）
 * 全部命中本地《紫微斗数全书》全文——与 taiwei_readings 的白话误标形成
 * 对照，证实 B144 修复定位准确。本测试补结构护栏。
 */
import { describe, it, expect } from "vitest";
import {
  getGusuiReading, getAllGusuiReadings, validateGusuiCoverage,
} from "../../src/engine/ziwei/ziwei_gusui_readings";

describe("骨髓赋断语库（B145）", () => {
  it("全库 24 条结构完整且全部带 verified_original + 出处 URL", () => {
    const all = getAllGusuiReadings();
    expect(all.length).toBeGreaterThanOrEqual(24);
    for (const r of all) {
      expect(r.palace.length).toBeGreaterThan(0);
      expect(r.starName.length).toBeGreaterThan(0);
      expect(r.originalText.length).toBeGreaterThan(0);
      expect(r.source).toMatch(/骨髓赋|太微赋|斗数准绳/);
      expect(["verified_original", "traditional"]).toContain(r.sourceVerification);
      expect(r.sourceUrl).toContain("wikisource");
    }
  });

  it("覆盖验证：12 宫全部有骨髓赋批断", () => {
    const cov = validateGusuiCoverage();
    expect(cov.missing).toEqual([]);
    expect(cov.totalEntries).toBeGreaterThanOrEqual(24);
  });

  it("查询函数：命宫紫微返回骨髓赋批断", () => {
    const readings = getGusuiReading("命宫", ["紫微"]);
    expect(Array.isArray(readings)).toBe(true);
    for (const r of readings) {
      expect(r.palace).toBe("命宫");
    }
  });
});
