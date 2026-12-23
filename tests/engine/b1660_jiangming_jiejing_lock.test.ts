/**
 * B1660 讲命捷径赋锁（L1731，庚日锚例族）
 */
import { describe, it, expect } from "vitest";
import { assessJiangmingJiejing } from "../../src/engine/bazi/bazi_jiangming_jiejing.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1660 讲命捷径赋锁", () => {
  it("锁1 印绶多宜见杀：庚日己戌戊=印2+丙=杀 命中（positive）", () => {
    // 庚日：己戌=正印、戊=偏印（土生金），丙=七杀（火克金阳干）
    const r = assessJiangmingJiejing(mk("丙辰", "己戌", "庚午", "戊寅"), "male");
    const r1 = r.rules.find((x) => x.id === "印绶多宜见杀")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
  });

  it("锁2 一位食神贤女：女命庚日壬食1无伤 命中；男命同柱 miss（性限域）", () => {
    // 庚日：壬=食神（金生水阳），无伤官（癸/辛不现）
    const f = assessJiangmingJiejing(mk("壬午", "丙戌", "庚午", "丁丑"), "female");
    const r2f = f.rules.find((x) => x.id === "一位食神富贵贤女")!;
    expect(r2f.hit).toBe(true);
    const m = assessJiangmingJiejing(mk("壬午", "丙戌", "庚午", "丁丑"), "male");
    const r2m = m.rules.find((x) => x.id === "一位食神富贵贤女")!;
    expect(r2m.hit).toBe(false);
    expect(r2m.reason).toContain("性限域");
  });

  it("锁3 满盘金水：干壬癸庚辛+支子酉子酉藏全金水 纯局命中（双向断语）", () => {
    // 干：壬癸庚辛全金水；支：子(癸)酉(辛)子(癸)酉(辛)——干4+藏4=8 全金水（纯局口径）
    const r = assessJiangmingJiejing(mk("壬子", "癸酉", "庚子", "辛酉"), "male");
    const r3 = r.rules.find((x) => x.id === "满盘金水淫邪智慧")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
  });

  it("锁4 官杀混财多夫重叠：女命庚日丁官1+丙杀1+甲乙财2 命中；男命 miss", () => {
    // 庚日：丁=正官透、丙=七杀透、财=干甲+卯藏乙共2（官杀透干+财干藏计数）
    const f = assessJiangmingJiejing(mk("甲午", "丙戌", "庚午", "丁卯"), "female");
    const r4f = f.rules.find((x) => x.id === "官杀混财多夫重叠")!;
    expect(r4f.hit).toBe(true);
    expect(r4f.verdict).toContain("negative");
    const m = assessJiangmingJiejing(mk("甲午", "丙戌", "庚午", "丁卯"), "male");
    const r4m = m.rules.find((x) => x.id === "官杀混财多夫重叠")!;
    expect(r4m.hit).toBe(false);
  });

  it("锁5 登记集完整性（coverageNote 含七则登记关键词）", () => {
    const r = assessJiangmingJiejing(mk("甲午", "壬申", "庚申", "戊寅"), "male");
    expect(r.coverageNote).toContain("scoring 重叠");
    expect(r.coverageNote).toContain("B1605");
    expect(r.coverageNote).toContain("寿元红线");
    expect(r.coverageNote).toContain("从格主干重叠");
  });
});
