/**
 * B677 守门：紫微安星主表逐位复核锁——禄存/擎羊陀罗/火星铃星/天马
 * 对拍通行法全对（正结论），防漂移固化。
 */
import { describe, expect, it } from "vitest";
import { LUCUN_TABLE, QINGYANG_TABLE, TUOLUO_TABLE, HUOXING_START, LINGXING_START, TIANMA_TABLE } from "../../src/engine/ziwei/ziwei_stars";

const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("B677 紫微安星主表逐位复核锁", () => {
  it("禄存十干全对（甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子）", () => {
    expect(LUCUN_TABLE).toEqual({
      甲: 2, 乙: 3, 丙: 5, 丁: 6, 戊: 5, 己: 6, 庚: 8, 辛: 9, 壬: 11, 癸: 0,
    });
  });

  it("擎羊=禄存顺一位 / 陀罗=禄存逆一位（十干逐位互锁）", () => {
    for (const gan of Object.keys(LUCUN_TABLE)) {
      expect(QINGYANG_TABLE[gan]).toBe((LUCUN_TABLE[gan] + 1) % 12, `${gan}擎羊`);
      expect(TUOLUO_TABLE[gan]).toBe((LUCUN_TABLE[gan] + 11) % 12, `${gan}陀罗`);
    }
  });

  it("火铃起宫对诀「申子辰寅戌扬/寅午戌丑卯方/巳酉丑卯戌位/亥卯未酉戌房」", () => {
    expect(HUOXING_START).toEqual({ 0: 2, 1: 3, 2: 1, 3: 9 });
    expect(LINGXING_START).toEqual({ 0: 10, 1: 10, 2: 3, 3: 10 });
    // 地支名义复核
    expect(ZHI[HUOXING_START[0]]).toBe("寅");
    expect(ZHI[LINGXING_START[0]]).toBe("戌");
    expect(ZHI[HUOXING_START[2]]).toBe("丑");
    expect(ZHI[LINGXING_START[2]]).toBe("卯");
    expect(ZHI[HUOXING_START[1]]).toBe("卯");
    expect(ZHI[LINGXING_START[1]]).toBe("戌");
    expect(ZHI[HUOXING_START[3]]).toBe("酉");
    expect(ZHI[LINGXING_START[3]]).toBe("戌");
  });

  it("年支天马四局全对（申子辰寅/巳酉丑亥/寅午戌申/亥卯未巳）", () => {
    expect(TIANMA_TABLE).toEqual({ 0: 2, 1: 11, 2: 8, 3: 5 });
    expect(ZHI[TIANMA_TABLE[2]]).toBe("申");
    expect(ZHI[TIANMA_TABLE[1]]).toBe("亥");
  });
});
