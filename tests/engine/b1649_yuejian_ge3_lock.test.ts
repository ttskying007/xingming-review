/**
 * B1649 月建生克歌收官批锁：子午冲提纲（L1658）/壬癸丑月金土（L1663）/己丑金局煞旺（L1665）/庚辛丑月禄申（L1667）
 */
import { describe, it, expect } from "vitest";
import { assessYuejianGe } from "../../src/engine/bazi/bazi_yuejian_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1649 月建生克歌收官批锁", () => {
  it("锁1 子宫午冲提纲：子月+支午 命中（L1658）", () => {
    const r = assessYuejianGe(mk("甲午", "丙子", "戊申", "庚申"));
    const r7 = r.rules.find((x) => x.id === "子宫午冲提纲")!;
    expect(r7.hit).toBe(true);
    expect(r7.verdict).toContain("negative");
    // 寿元句红线在非命中分支 reason 与 coverageNote 登记（hit 分支 reason 为命理描述）
    const r7b = assessYuejianGe(mk("甲子", "丙子", "戊申", "庚申"));
    expect(r7b.rules.find((x) => x.id === "子宫午冲提纲")!.reason).toContain("红线");
  });

  it("锁2 壬癸丑月金土：壬日丑月+干庚戊 命中（L1663）", () => {
    const r = assessYuejianGe(mk("戊子", "癸丑", "壬午", "庚子"));
    const r8 = r.rules.find((x) => x.id === "壬癸丑月金土")!;
    expect(r8.hit).toBe(true);
    expect(r8.verdict).toContain("positive");
  });

  it("锁3 己丑支金局煞旺：己日丑月+巳酉 命中（L1665）", () => {
    const r = assessYuejianGe(mk("乙巳", "己丑", "己酉", "庚午"));
    const r9 = r.rules.find((x) => x.id === "己丑支金局煞旺")!;
    expect(r9.hit).toBe(true);
    expect(r9.verdict).toContain("positive");
    // 缺支酉不中
    const r9b = assessYuejianGe(mk("乙卯", "己丑", "己巳", "庚午"));
    expect(r9b.rules.find((x) => x.id === "己丑支金局煞旺")!.hit).toBe(false);
  });

  it("锁4 庚辛丑月禄申：庚日丑月+支申 命中（L1667）+ 总量 10 条", () => {
    const r = assessYuejianGe(mk("戊申", "乙丑", "庚午", "丙戌"));
    const r10 = r.rules.find((x) => x.id === "庚辛丑月禄申")!;
    expect(r10.hit).toBe(true);
    expect(r10.verdict).toContain("positive");
    expect(r.rules.length).toBe(10);
  });
});
