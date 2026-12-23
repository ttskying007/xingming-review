/**
 * 紫微十二宫弱强与星辰落闲测试（B115 深度文献补全）
 *
 * 古籍来源：《紫微斗数全书》卷二（zwds_full.txt）：
 * - 定十二宫弱强：「男命 财帛、官禄、福德、迁移、田宅为强宫，子女、奴仆、
 *   兄弟、父母为弱宫。女命 夫君、子息、财帛、田宅、福德为强，余宫皆弱」
 * - 定十二宫星辰落闲：「紫微在子辰亥为闲宫，贪狼在寅辰，天相在辰戌，
 *   七杀在辰亥，天梁在巳酉，天机在巳，破军在巳申，武曲在申」
 *
 * 差异化：现行紫微无强宫/落闲判定——补全并接入本命强度分层。
 */
import { describe, it, expect } from "vitest";
import {
  MALE_STRONG_PALACES, FEMALE_STRONG_PALACES,
  XIAN_PALACE, isStrongPalace, isXianStar,
} from "../../src/engine/ziwei/ziwei_qiangxian.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("定十二宫弱强（全书原文）", () => {
  it("男命强宫：财帛官禄福德迁移田宅", () => {
    expect(MALE_STRONG_PALACES).toEqual(["财帛", "官禄", "福德", "迁移", "田宅"]);
  });
  it("女命强宫：夫妻子女财帛田宅福德", () => {
    expect(FEMALE_STRONG_PALACES).toEqual(["夫妻", "子女", "财帛", "田宅", "福德"]);
  });
  it("isStrongPalace 判强宫", () => {
    expect(isStrongPalace("官禄", "男")).toBe(true);
    expect(isStrongPalace("兄弟", "男")).toBe(false);
    expect(isStrongPalace("夫妻", "女")).toBe(true);
    expect(isStrongPalace("兄弟", "女")).toBe(false);
  });
});

describe("星辰落闲（全书落闲表）", () => {
  it("紫微子辰亥闲、贪狼寅辰闲、武曲申闲", () => {
    expect(XIAN_PALACE["紫微"]).toEqual([0, 4, 11]); // 子辰亥
    expect(XIAN_PALACE["贪狼"]).toEqual([2, 4]);     // 寅辰
    expect(XIAN_PALACE["武曲"]).toEqual([8]);        // 申
  });
  it("isXianStar 判落闲（0=子宫索引）", () => {
    expect(isXianStar("紫微", 0)).toBe(true);   // 子宫
    expect(isXianStar("紫微", 6)).toBe(false);  // 午宫非闲
    expect(isXianStar("武曲", 8)).toBe(true);   // 申宫
    expect(isXianStar("武曲", 0)).toBe(false);
  });
});

describe("接入本命强度分层（源码溯源）", () => {
  it("ziwei_yearly_strength 引用弱强/落闲并含古籍注释", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/ziwei/ziwei_yearly_strength.ts"), "utf-8");
    expect(src).toContain("isStrongPalace");
    expect(src).toContain("isXianStar");
    expect(src).toContain("定十二宫弱强");
    expect(src).toContain("星辰落闲");
  });
});
