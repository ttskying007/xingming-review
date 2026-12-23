/**
 * B1667 身弱论补+弃命从杀格首段五则锁（L1780/L1783-1787）
 */
import { describe, it, expect } from "vitest";
import { assessCongshaShenruo } from "../../src/engine/bazi/bazi_congsha_shenruo.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1667 弃命从杀身弱补锁", () => {
  it("锁1 癸酉见财成格：癸酉日+干丁财→positive", () => {
    // 癸日：丁=偏财
    const h = assessCongshaShenruo(mk("丁未", "辛丑", "癸酉", "乙卯"), "female");
    const r1 = h.rules.find((x) => x.id === "癸酉见财成格")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
  });

  it("锁2 癸巳火土透财：干丙戊透+支无亥子→positive；支亥→negative 露根", () => {
    // 干=丙戊火土2见+丙财透；支=巳巳未巳无亥子
    const h = assessCongshaShenruo(mk("丙午", "戊戌", "癸巳", "丁巳"), "male");
    const r2h = h.rules.find((x) => x.id === "癸巳火土透财")!;
    expect(r2h.hit).toBe(true);
    expect(r2h.verdict).toContain("positive");
    const n = assessCongshaShenruo(mk("乙亥", "丁亥", "癸巳", "丁巳"), "male");
    const r2n = n.rules.find((x) => x.id === "癸巳火土透财")!;
    expect(r2n.hit).toBe(true);
    expect(r2n.verdict).toContain("negative");
  });

  it("锁3 甲乙无根申酉目疾：甲日+申酉全+干庚+支无根→negative 目疾", () => {
    // 甲日庚=七杀；支申酉戌辰无亥卯未寅
    const h = assessCongshaShenruo(mk("戊戌", "癸酉", "甲申", "庚午"), "male");
    const r3 = h.rules.find((x) => x.id === "甲乙无根申酉目疾")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
    expect(r3.verdict).toContain("目疾");
  });

  it("锁4 戊己亥月身弱为美：戊日亥月→positive；己日卯月+比劫→negative", () => {
    const h = assessCongshaShenruo(mk("甲子", "乙亥", "戊辰", "壬子"), "male");
    const r4h = h.rules.find((x) => x.id === "戊己亥月身弱为美")!;
    expect(r4h.hit).toBe(true);
    expect(r4h.verdict).toContain("positive");
    // 己日卯月+干己比肩
    const n = assessCongshaShenruo(mk("己未", "丁卯", "己丑", "庚午"), "female");
    const r4n = n.rules.find((x) => x.id === "戊己亥月身弱为美")!;
    expect(r4n.hit).toBe(true);
    expect(r4n.verdict).toContain("negative");
  });

  it("锁5 庚金寅官火局：庚日+寅午戌全→positive+寿促登记不判", () => {
    const h = assessCongshaShenruo(mk("甲午", "丙寅", "庚戌", "戊寅"), "male");
    const r5 = h.rules.find((x) => x.id === "庚金寅官火局")!;
    expect(r5.hit).toBe(true);
    expect(r5.verdict).toContain("positive");
    expect(r5.verdict).toContain("登记不判");
  });
});
