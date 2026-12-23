/**
 * B1670 时上格增量+二不冲一三则锁（L1802-1811）
 */
import { describe, it, expect } from "vitest";
import { assessShishangGui } from "../../src/engine/bazi/bazi_shishang_gui.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1670 时上格增量锁", () => {
  it("锁1 时上偏财比肩忌：时干壬偏财+月干戊比肩→negative；无比劫+午月藏印劫→positive", () => {
    // 戊日壬=偏财；戊午月干戊=比肩（壬年丙午月，丁壬五虎遁）
    const n = assessShishangGui(mk("壬寅", "丙午", "戊申", "壬子"), "male");
    expect(n.rules.find((x) => x.id === "时上偏财比肩忌")!.verdict).toContain("positive");
    const n2 = assessShishangGui(mk("戊午", "戊午", "戊申", "壬子"), "male");
    const r1n = n2.rules.find((x) => x.id === "时上偏财比肩忌")!;
    expect(r1n.hit).toBe(true);
    expect(r1n.verdict).toContain("negative");
  });

  it("锁2 时上一杀权印：史弥远例乙日辛巳时+月干丙伤官→权印；年月杀透→negative", () => {
    const h = assessShishangGui(mk("甲申", "丙寅", "乙卯", "辛巳"), "male");
    const r2 = h.rules.find((x) => x.id === "时上一杀权印")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("权印");
    // 乙日年月干辛辛杀透无制（巳月乙? 辛巳月：乙庚年? 乙年起戊寅→巳=辛巳）
    const n = assessShishangGui(mk("辛酉", "辛巳", "乙卯", "辛巳"), "male");
    const r2n = n.rules.find((x) => x.id === "时上一杀权印")!;
    expect(r2n.hit).toBe(true);
    expect(r2n.verdict).toContain("negative");
  });

  it("锁3 二不冲一：子子午→豁免说明；无组合→不构成", () => {
    const h = assessShishangGui(mk("甲子", "丙子", "戊午", "壬戌"), "male");
    const r3 = h.rules.find((x) => x.id === "二不冲一")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("不冲");
    const n = assessShishangGui(mk("甲子", "丙寅", "戊午", "壬戌"), "male");
    expect(n.rules.find((x) => x.id === "二不冲一")!.hit).toBe(false);
  });
});
