/**
 * B1642 神峰通考·月建生克歌引擎锁（L1611-1630）
 * 3 条命局级实装 + coverageNote 大运域红线登记
 */
import { describe, it, expect } from "vitest";
import { assessYuejianGe } from "../../src/engine/bazi/bazi_yuejian_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1642 月建生克歌锁", () => {
  it("锁1 戊己寅月官杀荣身：戊日寅月+天干甲乙×2 命中（L1617）", () => {
    const r = assessYuejianGe(mk("甲寅", "丙寅", "戊午", "乙卯")); // 甲(杀)+乙(官)×2
    const r1 = r.rules.find((x) => x.id === "戊己寅月官杀荣身")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("荣身");
    // 单透不命中
    const r1b = assessYuejianGe(mk("庚寅", "丙寅", "戊午", "庚申"));
    expect(r1b.rules.find((x) => x.id === "戊己寅月官杀荣身")!.hit).toBe(false);
  });

  it("锁2 丙丁卯月忌金：丁日卯月+天干庚 命中（L1612）", () => {
    const r = assessYuejianGe(mk("庚子", "己卯", "丁丑", "庚子"));
    const r2 = r.rules.find((x) => x.id === "丙丁卯月忌金")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("negative");
  });

  it("锁3 甲乙卯月金降：甲日卯月+支申 命中（L1616）", () => {
    const r = assessYuejianGe(mk("壬申", "癸卯", "甲辰", "丙子"));
    const r3 = r.rules.find((x) => x.id === "甲乙卯月金降")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
  });

  it("锁4 非命中：庚日申月 三条全不中 + 大运域红线登记", () => {
    const r = assessYuejianGe(mk("甲申", "壬申", "庚辰", "丙戌"));
    expect(r.rules.every((x) => !x.hit)).toBe(true);
    expect(r.coverageNote).toContain("大运");
    expect(r.coverageNote).toContain("红线");
    expect(r.ruleBasis).toBe("神峰通考·月建生克歌");
  });
});
