/**
 * B1661 四言独步锁（L1734 起，庚日锚例族）
 */
import { describe, it, expect } from "vitest";
import { assessSiyanDubu } from "../../src/engine/bazi/bazi_siyan_dubu.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1661 四言独步锁", () => {
  it("锁1 干支同损财妻：庚申专禄日 命中（negative）", () => {
    const r = assessSiyanDubu(mk("甲午", "丙戌", "庚申", "丁丑"), "male");
    const r1 = r.rules.find((x) => x.id === "干支同损财妻")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("negative");
  });

  it("锁2 月令建禄：庚日申月=禄位+干财官现 成福 positive；无财官 祖业 negative", () => {
    // 庚日禄在申；甲=偏财 丙=七杀
    const y = assessSiyanDubu(mk("甲午", "丙申", "庚午", "丁丑"), "male");
    const r2y = y.rules.find((x) => x.id === "月令建禄见财官")!;
    expect(r2y.hit).toBe(true);
    expect(r2y.verdict).toContain("positive");
    // 无财官：己=印 壬=食 戊=偏印（无丁丙甲乙）
    const n = assessSiyanDubu(mk("己丑", "壬申", "庚午", "戊寅"), "male");
    const r2n = n.rules.find((x) => x.id === "月令建禄见财官")!;
    expect(r2n.hit).toBe(true);
    expect(r2n.verdict).toContain("negative");
  });

  it("锁3 先印后财辱/先财后印福：己印先于乙财→negative；乙财先于己印→positive", () => {
    // 庚日：己=正印 乙=正财（年己印 月乙财 → 印先财后=辱）
    const a = assessSiyanDubu(mk("己丑", "乙酉", "庚午", "丁丑"), "male");
    const r3a = a.rules.find((x) => x.id === "印财先后")!;
    expect(r3a.hit).toBe(true);
    expect(r3a.verdict).toContain("negative");
    const b = assessSiyanDubu(mk("乙酉", "己丑", "庚午", "丁丑"), "male");
    const r3b = b.rules.find((x) => x.id === "印财先后")!;
    expect(r3b.verdict).toContain("positive");
  });

  it("锁4 时上偏财怕兄弟：庚日甲偏财时透+年己印无比劫 miss；加庚比肩 hit", () => {
    const m = assessSiyanDubu(mk("己丑", "丙戌", "庚午", "甲申"), "male");
    const r4m = m.rules.find((x) => x.id === "时上偏财怕兄弟")!;
    expect(r4m.hit).toBe(false);
    const h = assessSiyanDubu(mk("庚子", "丙戌", "庚午", "甲申"), "male");
    const r4h = h.rules.find((x) => x.id === "时上偏财怕兄弟")!;
    expect(r4h.hit).toBe(true);
    expect(r4h.verdict).toContain("negative");
  });

  it("锁5 天元一气地物同：庚申×4 命中（positive）", () => {
    const r = assessSiyanDubu(mk("庚申", "庚申", "庚申", "庚申"), "male");
    const r5 = r.rules.find((x) => x.id === "天元一气地物同")!;
    expect(r5.hit).toBe(true);
    expect(r5.verdict).toContain("positive");
  });

  it("锁6 官杀重逢制杀有功：庚日丙杀+丁官2+壬食制 命中（positive）", () => {
    const r = assessSiyanDubu(mk("丁丑", "丙戌", "庚午", "壬午"), "male");
    const r6 = r.rules.find((x) => x.id === "官杀重逢制杀有功")!;
    expect(r6.hit).toBe(true);
    expect(r6.verdict).toContain("positive");
  });
});
