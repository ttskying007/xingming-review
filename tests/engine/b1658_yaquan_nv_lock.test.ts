/**
 * B1658 崖泉女命赋锁（L1722-1732，仅女命）
 */
import { describe, it, expect } from "vitest";
import { assessYaquanNv } from "../../src/engine/bazi/bazi_yaquan_nv.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1658 崖泉女命赋锁", () => {
  it("锁1 无官看财：女命+官杀不透+财现 命中（L1724）", () => {
    // 庚日：甲乙=财，无官杀透
    const r = assessYaquanNv(mk("甲午", "乙酉", "庚申", "戊寅"), "female");
    const r1 = r.rules.find((x) => x.id === "无官看财富贵真")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
  });

  it("锁2 官透则锁1 miss（miss 分支含两读登记）", () => {
    // 庚日：丁=官透
    const r = assessYaquanNv(mk("甲午", "丁丑", "庚申", "乙酉"), "female");
    const r1 = r.rules.find((x) => x.id === "无官看财富贵真")!;
    expect(r1.hit).toBe(false);
    expect(r1.reason).toContain("登记");
  });

  it("锁3 食禄财现：女命+干食神+干财 命中（L1725）", () => {
    // 庚日：壬=食神，甲=财
    const r = assessYaquanNv(mk("甲午", "壬申", "庚申", "戊寅"), "female");
    const r2 = r.rules.find((x) => x.id === "食禄财现子贵夫荣")!;
    expect(r2.hit).toBe(true);
  });

  it("锁4 男命不评（genderScoped 诚实化）", () => {
    const r = assessYaquanNv(mk("甲午", "壬申", "庚申", "戊寅"), "male");
    expect(r.genderScoped).toBe(false);
    expect(r.rules.length).toBe(0);
  });
});
