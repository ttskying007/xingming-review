/**
 * B1662 四言独步金神与特例格锁（L1746-1748，庚日锚例族）
 */
import { describe, it, expect } from "vitest";
import { assessJinshenSeries } from "../../src/engine/bazi/bazi_jinshen_series.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1662 金神与特例格锁", () => {
  it("锁1 金神带杀：庚日时柱己巳金神+丙七杀透 命中（positive）；癸酉时无杀 miss", () => {
    const h = assessJinshenSeries(mk("丙午", "丁亥", "庚午", "己巳"), "male");
    const r1 = h.rules.find((x) => x.id === "金神带杀身旺为奇")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
    const m = assessJinshenSeries(mk("壬午", "丁亥", "庚午", "癸未"), "male");
    const r1m = m.rules.find((x) => x.id === "金神带杀身旺为奇")!;
    expect(r1m.hit).toBe(false);
  });

  it("锁2 甲乙丑月金神月干杀：甲日辛丑月（正官宽口径）癸酉金神时 命中（negative 健康域）", () => {
    // 甲日：辛=正官（庚丑月柱历法非法，官杀宽口径取辛丑）
    const r = assessJinshenSeries(mk("丙午", "辛丑", "甲午", "癸酉"), "male");
    const r2 = r.rules.find((x) => x.id === "甲乙丑月金神见杀目不明")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("negative");
  });

  it("锁3 二庚夹丙：年庚月丙日庚时庚 命中（positive）", () => {
    const r = assessJinshenSeries(mk("庚子", "丙戌", "庚午", "庚辰"), "male");
    const r3 = r.rules.find((x) => x.id === "二庚夹丙")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("positive");
  });

  it("锁4 辛日坐巳官印遇禄：辛巳日 命中（positive）", () => {
    const r = assessJinshenSeries(mk("甲午", "丁丑", "辛巳", "己丑"), "male");
    const r4 = r.rules.find((x) => x.id === "辛日坐巳官印遇禄")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("positive");
  });

  it("锁5 金遇火透土：庚日火土并透→positive；辛日火土并透→negative", () => {
    const g = assessJinshenSeries(mk("丙午", "己丑", "庚午", "戊寅"), "male");
    const r5g = g.rules.find((x) => x.id === "金遇火透土")!;
    expect(r5g.hit).toBe(true);
    expect(r5g.verdict).toContain("positive");
    const x = assessJinshenSeries(mk("丙午", "己丑", "辛巳", "戊寅"), "male");
    const r5x = x.rules.find((x) => x.id === "金遇火透土")!;
    expect(r5x.verdict).toContain("negative");
  });

  it("锁6 壬寅壬戌阳土透干：壬寅日+戊透+无己 命中（positive）；己混官 miss", () => {
    const h = assessJinshenSeries(mk("甲午", "丙寅", "壬寅", "戊申"), "male");
    const r6 = h.rules.find((x) => x.id === "壬寅壬戌阳土透干")!;
    expect(r6.hit).toBe(true);
    expect(r6.verdict).toContain("positive");
    const m = assessJinshenSeries(mk("己未", "丙寅", "壬寅", "戊申"), "male");
    const r6m = m.rules.find((x) => x.id === "壬寅壬戌阳土透干")!;
    expect(r6m.hit).toBe(false);
  });
});
