/**
 * B1643 月建生克歌第二批锁：午宫怕水子冲（L1633）/甲乙戌月忌金（L1643）/壬戌月忌财过（L1646）
 */
import { describe, it, expect } from "vitest";
import { assessYuejianGe } from "../../src/engine/bazi/bazi_yuejian_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1643 月建生克歌第二批锁", () => {
  it("锁1 午宫怕水子来冲：午月+支子 命中（L1633）", () => {
    const r = assessYuejianGe(mk("甲子", "庚午", "丙寅", "戊子"));
    const r4 = r.rules.find((x) => x.id === "午宫怕水子来冲")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("negative");
    // 非午月不中
    const r4b = assessYuejianGe(mk("甲子", "庚辰", "丙寅", "戊子"));
    expect(r4b.rules.find((x) => x.id === "午宫怕水子来冲")!.hit).toBe(false);
  });

  it("锁2 甲乙戌月忌金：乙日戌月+天干庚辛 命中（L1643）", () => {
    const r = assessYuejianGe(mk("庚戌", "丙戌", "乙卯", "辛巳"));
    const r5 = r.rules.find((x) => x.id === "甲乙戌月忌金")!;
    expect(r5.hit).toBe(true);
    expect(r5.verdict).toContain("negative");
  });

  it("锁3 壬戌月忌财过：壬日戌月+戊己×2 命中（L1646）", () => {
    const r = assessYuejianGe(mk("戊戌", "壬戌", "壬辰", "己酉"));
    const r6 = r.rules.find((x) => x.id === "壬戌月忌财过")!;
    expect(r6.hit).toBe(true);
    expect(r6.verdict).toContain("negative");
    // 单透不中
    const r6b = assessYuejianGe(mk("戊戌", "壬戌", "壬辰", "庚戌"));
    expect(r6b.rules.find((x) => x.id === "壬戌月忌财过")!.hit).toBe(false);
  });

  it("锁4 总量：6 条规则+coverageNote 新增登记（B1649 收官批扩至 10）", () => {
    const r = assessYuejianGe(mk("甲子", "庚辰", "丙寅", "戊子"));
    expect(r.rules.length).toBe(10); // B1642:3 + B1643:3 + B1649:4
    expect(r.coverageNote).toContain("B1643");
    expect(r.coverageNote).toContain("去煞");
  });
});
