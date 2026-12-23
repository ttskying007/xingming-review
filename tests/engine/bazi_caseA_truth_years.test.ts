/**
 * 正确生日真值年三规则补全测试（B122）
 *
 * 案例 A 实际生日：1984-12-10 10:00（甲子丙子戊寅丁巳，真值文档）
 * - 2007 失业：亥巳冲时支（丁巳时，丁=正印庇护星被冲）→ CAREER_BLOCK
 * - 2009 换地方：戊寅大运驿马 + 流年动象 → MIGRATION
 * - 2023 分手：癸卯年子卯刑（卯 vs 年支子）→ MARRIAGE_CONFLICT
 */
import { describe, it, expect } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { getBaziEventWindows } from "../../src/engine/bazi/bazi_monthly_event_engine.ts";

const chart = calculateBazi("1984-12-10 10:00:00", 114.3, 30.6, "Asia/Shanghai", "男");
function dayunOf(year: number): string {
  if (year < 2003) return "丁丑";
  if (year < 2013) return "戊寅";
  if (year < 2023) return "己卯";
  if (year < 2033) return "庚辰";
  return "辛巳";
}
function typesOf(year: number): Set<string> {
  return new Set(getBaziEventWindows(chart, 1984, year, dayunOf(year)).map((w) => w.eventType));
}

describe("案例 A 正确生日真值年（B122）", () => {
  it("2007 失业 → CAREER_BLOCK 命中（时支冲）", () => {
    expect(typesOf(2007).has("CAREER_BLOCK")).toBe(true);
  });
  it("2009 换地方 → MIGRATION 命中（大运驿马+动象）", () => {
    expect(typesOf(2009).has("MIGRATION_EVENT")).toBe(true);
  });
  it("2023 分手 → MARRIAGE_CONFLICT 命中（子卯刑）", () => {
    expect(typesOf(2023).has("MARRIAGE_CONFLICT")).toBe(true);
  });
  it("2024 结婚 → MARRIAGE_FORMATION + CAREER_BLOCK 命中", () => {
    const t = typesOf(2024);
    expect(t.has("MARRIAGE_FORMATION")).toBe(true);
    expect(t.has("CAREER_BLOCK")).toBe(true);
  });
  it("2019 加薪 → CAREER_RISE/WEALTH_GAIN 命中", () => {
    const t = typesOf(2019);
    expect(t.has("CAREER_RISE") || t.has("WEALTH_GAIN")).toBe(true);
  });
});
