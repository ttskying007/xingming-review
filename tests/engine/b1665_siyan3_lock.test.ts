/**
 * B1665 四言独步续批二（含身弱论）六则锁（L1768-1770）
 */
import { describe, it, expect } from "vitest";
import { assessSiyanDubu3 } from "../../src/engine/bazi/bazi_siyan_dubu3.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1665 四言独步续批二锁", () => {
  it("锁1 甲己日金神：甲日己巳时+干丙火→positive；己日金神无须火→positive", () => {
    // 甲日：丙=食神；金神时=己巳（甲日己巳时合法）
    const h = assessSiyanDubu3(mk("丙午", "丁丑", "甲午", "己巳"), "male");
    const r1 = h.rules.find((x) => x.id === "甲己日金神")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
    expect(r1.reason).toContain("干火透");
    // 己日金神：己日乙丑时（甲己日甲子起→丑=乙丑）
    const j = assessSiyanDubu3(mk("甲午", "丁丑", "己未", "乙丑"), "female");
    const r1j = j.rules.find((x) => x.id === "甲己日金神")!;
    expect(r1j.hit).toBe(true);
    expect(r1j.verdict).toContain("何劳火制");
    // 甲日金神无火
    const m = assessSiyanDubu3(mk("辛未", "癸丑", "甲午", "己巳"), "male");
    const r1m = m.rules.find((x) => x.id === "甲己日金神")!;
    expect(r1m.verdict).toContain("两读登记");
  });

  it("锁2 六甲寅月透财：甲日寅月+干己财→positive", () => {
    // 甲日：己=正财
    const h = assessSiyanDubu3(mk("己巳", "丙寅", "甲午", "己巳"), "male");
    const r2 = h.rules.find((x) => x.id === "六甲寅月透财")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("positive");
  });

  it("锁3 土生四季日坐庚辛：庚戌日→positive", () => {
    const h = assessSiyanDubu3(mk("甲午", "丙子", "庚戌", "丁丑"), "male");
    const r3 = h.rules.find((x) => x.id === "土生四季日坐庚辛")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("positive");
  });

  it("锁4 壬坐午位禄马同乡：壬午日+寅午戌全→positive", () => {
    const h = assessSiyanDubu3(mk("甲午", "丙寅", "壬午", "庚戌"), "male");
    const r4 = h.rules.find((x) => x.id === "壬坐午位禄马同乡")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("positive");
  });

  it("锁5 伤官之格女人：女命伤官+财印→positive；无财印→negative；男命不评", () => {
    // 癸日：乙=食神? 癸日伤官=乙? 癸水生乙木阴阴?癸阴水→乙阴木=食神。伤官=甲。
    const p = assessSiyanDubu3(mk("甲辰", "丁丑", "癸卯", "乙卯"), "female");
    // 癸日干甲=伤官；丁=偏财→positive
    const r5p = p.rules.find((x) => x.id === "伤官之格女人")!;
    expect(r5p.hit).toBe(true);
    expect(r5p.verdict).toContain("positive");
    // 无财印：甲辰年（甲伤官）+癸卯日+乙卯时（乙=食神）+月干?须无财（丙丁?癸日财=丙丁火）无印（庚辛）
    const n = assessSiyanDubu3(mk("甲辰", "甲寅", "癸卯", "乙卯"), "female");
    const r5n = n.rules.find((x) => x.id === "伤官之格女人")!;
    expect(r5n.hit).toBe(true);
    expect(r5n.verdict).toContain("negative");
    const m = assessSiyanDubu3(mk("甲辰", "丁丑", "癸卯", "乙卯"), "male");
    const r5m = m.rules.find((x) => x.id === "伤官之格女人")!;
    expect(r5m.hit).toBe(false);
    expect(r5m.reason).toContain("男命不评");
  });

  it("锁6 己入亥宫阴木：己亥日+干乙+月干丁印→positive；无印→negative", () => {
    // 己日：乙=七杀、丁=偏印
    const h = assessSiyanDubu3(mk("乙亥", "丁丑", "己亥", "甲子"), "female");
    const r6h = h.rules.find((x) => x.id === "己入亥宫阴木")!;
    expect(r6h.hit).toBe(true);
    expect(r6h.verdict).toContain("positive");
    const n = assessSiyanDubu3(mk("乙亥", "辛丑", "己亥", "甲子"), "female");
    const r6n = n.rules.find((x) => x.id === "己入亥宫阴木")!;
    expect(r6n.hit).toBe(true);
    expect(r6n.verdict).toContain("negative");
  });
});
