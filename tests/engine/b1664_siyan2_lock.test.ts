/**
 * B1664 四言独步续批五则锁（L1758-1760）
 */
import { describe, it, expect } from "vitest";
import { assessSiyanDubu2 } from "../../src/engine/bazi/bazi_siyan_dubu2.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1664 四言独步续批五则锁", () => {
  it("锁1 癸日阴煞重逢：癸日干己×2+无戊 命中（positive）；己仅1位 miss", () => {
    // 癸日：己=七杀、戊=正官
    const h = assessSiyanDubu2(mk("己未", "己丑", "癸卯", "甲寅"), "male");
    const r1 = h.rules.find((x) => x.id === "癸日阴煞重逢")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
    const m = assessSiyanDubu2(mk("己未", "丁丑", "癸卯", "甲寅"), "male");
    const r1m = m.rules.find((x) => x.id === "癸日阴煞重逢")!;
    expect(r1m.hit).toBe(false);
  });

  it("锁2 乙日酉月见水：乙日酉月干癸 命中（positive）", () => {
    // 乙日：癸=偏印（水）
    const h = assessSiyanDubu2(mk("癸未", "辛酉", "乙巳", "丁丑"), "male");
    const r2 = h.rules.find((x) => x.id === "乙日酉月见水为奇")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("positive");
  });

  it("锁3 庚日申时金局：申子辰全（子申辰子） 命中（negative）", () => {
    const h = assessSiyanDubu2(mk("壬子", "戊申", "庚辰", "甲申"), "male");
    const r3 = h.rules.find((x) => x.id === "庚日申时金局劫妻")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
  });

  it("锁4 时煞根数双分支：庚日时干丙=七杀+时支藏干无杀根（positive，多根结构空集诚实登记）", () => {
    const duo = assessSiyanDubu2(mk("壬子", "戊申", "庚申", "丙子"), "male");
    // 丙子时：时支子藏癸=伤官非杀根；改用丙戌时验多根：戌藏戊辛丁，无丙根——用丁亥?丁=正官。
    // 庚日七杀=丙；时支含丙根：巳（藏丙）。丙=时干+巳=时支：丙巳时?不存在（庚日巳时=辛巳）。
    // 庚日合法时柱含七杀透：丙子丙戌丙申丙午丙辰丙寅（庚日起丙子）。杀根：寅藏甲非丙；申藏庚壬戊非丙；
    // 巳不出现于庚日时支。→庚日时杀多根结构空集（诚实登记）；无根分支验：丙子时藏癸无杀根→positive。
    const r4 = duo.rules.find((x) => x.id === "时煞根数")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("positive");
    expect(r4.reason).toContain("无杀根");
  });

  it("锁5 日禄居时：庚日子≠禄 miss；庚日申时=禄 命中（positive）", () => {
    const m = assessSiyanDubu2(mk("壬子", "戊申", "庚申", "丙子"), "male");
    const r5m = m.rules.find((x) => x.id === "日禄居时青云得路")!;
    expect(r5m.hit).toBe(false);
    const h = assessSiyanDubu2(mk("甲子", "癸酉", "庚辰", "甲申"), "male");
    const r5h = h.rules.find((x) => x.id === "日禄居时青云得路")!;
    expect(r5h.hit).toBe(true);
    expect(r5h.verdict).toContain("positive");
  });
});
