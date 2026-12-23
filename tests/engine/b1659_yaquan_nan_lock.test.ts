/**
 * B1659 崖泉男命赋锁（L1711-1712，仅男命）
 */
import { describe, it, expect } from "vitest";
import { assessYaquanNan } from "../../src/engine/bazi/bazi_yaquan_nan.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1659 崖泉男命赋锁", () => {
  it("锁1 官星得禄日时：庚日丁官禄在午坐日支午 命中（positive）", () => {
    // 庚日：丁=正官（火克金、阴干），丁禄在午，日支午
    const r = assessYaquanNan(mk("丁卯", "丙戌", "庚午", "己卯"), "male");
    const r4 = r.rules.find((x) => x.id === "官星得禄生贤郎")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("positive");
  });

  it("锁2 财官入墓：庚日金局财=木官=火，戌藏辛丁戊→丁=火官入墓 命中（negative）", () => {
    const r = assessYaquanNan(mk("甲午", "丙戌", "庚申", "己卯"), "male");
    const r2 = r.rules.find((x) => x.id === "财官入墓损子妻")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("negative");
  });

  it("锁3 月令财绝：庚日财=木，甲绝在申，月支申 命中（negative）", () => {
    const r = assessYaquanNan(mk("甲午", "壬申", "庚申", "己卯"), "male");
    const r3 = r.rules.find((x) => x.id === "月令财绝妻无助")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
  });

  it("锁4 女命不评（genderScoped 诚实化）", () => {
    const r = assessYaquanNan(mk("甲午", "壬申", "庚申", "己卯"), "female");
    expect(r.genderScoped).toBe(false);
    expect(r.rules.length).toBe(0);
  });
});
