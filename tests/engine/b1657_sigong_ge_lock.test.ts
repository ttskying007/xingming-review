/**
 * B1657 四宫全格锁（万尚书琼玑三盘赋 L1697）
 * 「寅申巳亥兼全，位至三公之列；子午卯酉全备，职封一品之官。」
 */
import { describe, it, expect } from "vitest";
import { assessSigongGe } from "../../src/engine/bazi/bazi_sigong_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1657 四宫全格锁", () => {
  it("锁1 四生全命中（寅申巳亥各一支）", () => {
    const r = assessSigongGe(mk("甲寅", "壬申", "乙巳", "丁亥"));
    const r1 = r.rules.find((x) => x.id === "四生全三公")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
  });

  it("锁2 四正全命中（子午卯酉各一支）", () => {
    const r = assessSigongGe(mk("甲子", "庚午", "丁卯", "癸酉"));
    const r2 = r.rules.find((x) => x.id === "四正全一品")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("positive");
  });

  it("锁3 非命中：混合支双规则均 miss（miss 分支含需集说明）", () => {
    const r = assessSigongGe(mk("甲子", "丙寅", "戊申", "庚申"));
    const r1 = r.rules.find((x) => x.id === "四生全三公")!;
    const r2 = r.rules.find((x) => x.id === "四正全一品")!;
    expect(r1.hit).toBe(false);
    expect(r2.hit).toBe(false);
    expect(r1.reason).toContain("需含寅申巳亥");
    expect(r2.reason).toContain("需含子午卯酉");
  });

  it("锁4 规则总量=2 + coverageNote 登记在案", () => {
    const r = assessSigongGe(mk("甲子", "丙寅", "戊申", "庚申"));
    expect(r.rules.length).toBe(2);
    expect(r.coverageNote).toContain("重叠");
  });
});
