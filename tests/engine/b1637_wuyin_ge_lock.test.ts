/**
 * B1637 神峰通考·五阴歌引擎锁（L1556-1562）
 * 4 实装条 + coverageNote 两登记（寿元红线/会午两读）
 */
import { describe, it, expect } from "vitest";
import { assessWuyinGe } from "../../src/engine/bazi/bazi_wuyin_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1637 五阴歌锁", () => {
  it("锁1 福德秀气：己日+支见酉 命中（L1557）", () => {
    const r = assessWuyinGe(mk("丙子", "癸酉", "己卯", "甲戌"));
    const r1 = r.rules.find((x) => x.id === "福德秀气")!;
    expect(r1.hit).toBe(true);
    expect(r1.reason).toContain("酉");
    expect(r1.reason).toContain("登记不判");
    expect(r1.citation).toBe("L1557");
  });

  it("锁2 阴木八月：乙日+支巳+酉月 命中官禄条（L1558）", () => {
    const r = assessWuyinGe(mk("丁丑", "乙酉", "乙巳", "丙戌"));
    const r2 = r.rules.find((x) => x.id === "阴木八月官禄")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("倾向提示");
  });

  it("锁3 癸酉丑迟延：癸日+支酉 命中（L1560）", () => {
    const r = assessWuyinGe(mk("戊子", "辛酉", "癸未", "壬戌"));
    const r3 = r.rules.find((x) => x.id === "癸酉丑迟延")!;
    expect(r3.hit).toBe(true);
  });

  it("锁4 从革火混杂：辛日+支全巳酉丑+天干丁 命中（L1561-1562）", () => {
    const r = assessWuyinGe(mk("丁巳", "己酉", "辛丑", "戊戌"));
    const r4 = r.rules.find((x) => x.id === "从革火混杂")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("倾向提示非定性");
  });

  it("锁5 非命中：甲日 四条全不命中 + coverageNote 寿元红线/会午两读登记", () => {
    const r = assessWuyinGe(mk("甲子", "甲子", "甲辰", "甲戌"));
    expect(r.rules.every((x) => !x.hit)).toBe(true);
    expect(r.coverageNote).toContain("红线");
    expect(r.coverageNote).toContain("会午");
    expect(r.ruleBasis).toBe("神峰通考·五阴歌");
  });
});
