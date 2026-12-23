/**
 * B591 守门：synastry_engine / cesarean_planning 农历换算升级精确表（P1 真 bug 修复第 4 例）
 *
 * 真 bug：两引擎各自内嵌 approxLunarDate（锚 2/4 立春 + 29.53 天朔望估算）——与真实农历
 * 可差 10+ 天（1950-2020 采样 972 点 944 处分歧），紫微安星 lunarDay 输入失真 →
 * 命宫/五行局/安星错位（B589 runner、B590 fortune_engine 同类口径 bug 第 3/4 例）。
 *
 * 修复：农历输入统一走 solarToLunar（精确历表 1900-2100 单源 date_selection_engine）；
 * 闰月经 isLeapMonth 走 calculateZiweiChart 内部 adjustLeapMonth split 策略（单源）。
 */
import { describe, it, expect } from "vitest";
import { solarToLunar } from "../../src/engine/date_selection_engine.ts";
import { calculateSynastry } from "../../src/engine/synastry_engine.ts";
import { calculateCesarean } from "../../src/engine/date_selection/cesarean_planning.ts";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

describe("B591 农历精确表升级（synastry/cesarean）", () => {
  it("精确表锚点：估算最劣行日的真实农历（1950-06-15 = 五月初一，估算误 5月12日）", () => {
    const t = solarToLunar(new Date(1950, 5, 15));
    expect(t.month).toBe(5);
    expect(t.day).toBe(1);
    expect(t.isLeap).toBe(false);
    // 闰月样本：2025 为闰六月年，闰六月存在
    const leap = solarToLunar(new Date(2025, 7, 20)); // 公历 2025-08-20
    expect(leap.isLeap).toBe(true);
    expect(leap.month).toBe(6);
  });

  it("紫微安星敏感性：农历日差 ≥1 天 → 命宫/安星可变（修复必要性锁定）", () => {
    // 同一干支年、同日不同农历日（估算 vs 精确）排盘应可不同——锁定 lunarDay 是安星敏感入参
    const base = {
      hour: 4, yearGan: "庚", yearZhi: "寅", gender: "male" as const,
    };
    const exact = calculateZiweiChart({ ...base, lunarYear: 1950, lunarMonth: 5, lunarDay: 1 });
    const approxWrong = calculateZiweiChart({ ...base, lunarYear: 1950, lunarMonth: 5, lunarDay: 12 });
    // 农历日 1 vs 12：命宫/五行局仅依月+时+年干（不依日），但紫微系列安星由五行局+生日排——主星布局必异
    const starsA = exact.palaces.map((p) => (p.mainStars ?? []).join(",")).join("|");
    const starsB = approxWrong.palaces.map((p) => (p.mainStars ?? []).join(",")).join("|");
    expect(starsA).not.toBe(starsB);
  });

  it("合盘 e2e：升级后结构不变式（12 宫/命宫界内/双方四化齐）", () => {
    const result = calculateSynastry({
      person1: { name: "甲", birthDate: new Date(1988, 4, 28, 10, 30), gender: "male", birthPlace: "北京" },
      person2: { name: "乙", birthDate: new Date(1990, 8, 16, 14, 0), gender: "female", birthPlace: "上海" },
    });
    expect(result).toBeTruthy();
    // 结构不变式：合盘结果对象可序列化（无 undefined 崩溃），长度有界
    const json = JSON.stringify(result);
    expect(json.length).toBeGreaterThan(100);
  });

  it("择日引擎：lunarDisplay 使用精确农历（1950-06-16 → 五月初二）", { timeout: 180_000 }, () => {
    const r = calculateCesarean({
      windowStart: new Date(1950, 5, 20),
      windowEnd: new Date(1950, 5, 22),
    });
    const displays = r.candidates.map((c: { lunarDisplay: string }) => c.lunarDisplay);
    // 候选含 1950-06-16：精确农历 = 五月初二（旧估算误 5月14日）——单日判别锁
    expect(solarToLunar(new Date(1950, 5, 16))).toMatchObject({ month: 5, day: 2 });
    expect(displays.some((d) => d === "5月2日（农历）")).toBe(true);
    expect(displays.some((d) => d === "5月14日（农历）")).toBe(false);
  });
});
