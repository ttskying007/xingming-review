/**
 * B1673 归禄格锁（L1826-1828）
 */
import { describe, it, expect } from "vitest";
import { assessGuiluGe } from "../../src/engine/bazi/bazi_guilu_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1673 归禄格锁", () => {
  it("锁1 古籍例张统领 甲子丙子癸丑壬子：癸禄子+干无官杀→positive 青云得路", () => {
    const r = assessGuiluGe(mk("甲子", "丙子", "癸丑", "壬子"), "male").rules[0];
    expect(r.hit).toBe(true);
    expect(r.verdict).toContain("positive");
    expect(r.verdict).toContain("青云得路");
  });
  it("锁2 古籍例蔡文辉 甲子丁丑乙丑己卯：乙禄卯→positive；干透官杀→negative 羁绊", () => {
    const r = assessGuiluGe(mk("甲子", "丁丑", "乙丑", "己卯"), "male").rules[0];
    expect(r.hit).toBe(true);
    expect(r.verdict).toContain("positive");
    // 同例年干换庚（乙之正官）→negative
    const rn = assessGuiluGe(mk("庚子", "丁丑", "乙丑", "己卯"), "male").rules[0];
    expect(rn.hit).toBe(true);
    expect(rn.verdict).toContain("negative");
  });
  it("锁3 时支非禄位→不构成", () => {
    const r = assessGuiluGe(mk("甲子", "丙子", "癸丑", "丁巳"), "male").rules[0];
    expect(r.hit).toBe(false);
  });
});
