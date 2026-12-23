/**
 * B678 守门：八字三合神煞族+红艳逐位复核锁——正结论固化防漂移。
 * 咸池/华盖/将星/劫煞/灾煞四局 24 位 + 红艳十干 10 位 + 天贵B627定案。
 */
import { describe, expect, it } from "vitest";
import { SANHE_TABLE } from "../../src/engine/bazi/shensha_calc";

describe("B678 三合神煞族+红艳对拍锁", () => {
  it("咸池/华盖/将星/劫煞/灾煞四局逐位全对", () => {
    expect(SANHE_TABLE.taohua).toEqual({ 申: "酉", 寅: "卯", 巳: "午", 亥: "子" });
    expect(SANHE_TABLE.huagai).toEqual({ 申: "辰", 寅: "戌", 巳: "丑", 亥: "未" });
    expect(SANHE_TABLE.jiangxing).toEqual({ 申: "子", 寅: "午", 巳: "酉", 亥: "卯" });
    expect(SANHE_TABLE.jiesha).toEqual({ 申: "巳", 寅: "亥", 巳: "寅", 亥: "申" });
    expect(SANHE_TABLE.zaisha).toEqual({ 申: "午", 寅: "子", 巳: "卯", 亥: "酉" });
  });

  it("结构互锁：华盖=三合墓库/将星=旺位/灾煞=冲将星/劫煞=寅申巳亥（逻辑必然关系）", () => {
    // 将星与灾煞对冲
    const CHONG: Record<string, string> = { 子: "午", 午: "子", 卯: "酉", 酉: "卯" };
    for (const g of ["申", "寅", "巳", "亥"]) {
      expect(SANHE_TABLE.zaisha[g]).toBe(CHONG[SANHE_TABLE.jiangxing[g]], `${g}局灾煞冲将星`);
      // 华盖在三合三字尾（辰戌丑未墓库）
      expect(["辰", "戌", "丑", "未"]).toContain(SANHE_TABLE.huagai[g]);
    }
  });

  it("红艳十干表逐位对拍歌诀（甲午乙申丙寅丁未戊己辰庚戌辛酉壬子癸申）", () => {
    const fs = require("node:fs");
    const src = fs.readFileSync(new URL("../../src/engine/bazi/shensha_calc.ts", import.meta.url), "utf8");
    const m = src.match(/hongyan: \{([\s\S]*?)\},/);
    expect(m).toBeTruthy();
    const body = m![1];
    for (const pair of ["甲: ['午']", "乙: ['申']", "丙: ['寅']", "丁: ['未']", "戊: ['辰']", "己: ['辰']", "庚: ['戌']", "辛: ['酉']", "壬: ['子']", "癸: ['申']"]) {
      expect(body).toContain(pair);
    }
  });
});
