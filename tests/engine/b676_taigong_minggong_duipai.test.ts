/**
 * B676 守门：八字胎元/命宫/身宫对拍锁——三公式权威锚固化
 * 胎元：月干进一月支进三（通说）；命宫：《三命通会》(5-月-时) 含原文实例；
 * 身宫：《紫微斗数全书》通行 (月支序+时支序)（developer_note 已注）。
 */
import { describe, expect, it } from "vitest";
import { calculateTaiGong } from "../../src/engine/bazi/bazi_taigong";

const CHART = {
  year: { gan: "甲", zhi: "子" },
  month: { gan: "丙", zhi: "辰" }, // 三月
  day: { gan: "戊", zhi: "午" },
  hour: { gan: "庚", zhi: "戌" }, // 戌时——三命通会实例条件
} as any;

const RESULT = calculateTaiGong(CHART);

describe("B676 胎元命宫身宫对拍锁", () => {
  it("命宫：《三命通会》原文实例 甲子年三月戌时→命坐卯宫", () => {
    expect(RESULT.minggong.dizhi).toBe("卯");
    // 五虎遁：甲年→丙寅起 → 卯宫天干丁
    expect(RESULT.minggong.tiangan).toBe("丁");
  });

  it("胎元：月干进一月支进三（丙辰月→丁未）", () => {
    expect(RESULT.taiyuan.ganzhi).toBe("丁未");
  });

  it("身宫：斗数通行 (月支+时支)——三月戌时→辰(4)+戌(10)=14%12=2→寅", () => {
    expect(RESULT.shengong.dizhi).toBe("寅");
  });

  it("身宫手算复核：正月子时→寅/正月午时→申（通行顺数至生时）", () => {
    const r2 = calculateTaiGong({ ...CHART, month: { gan: "丙", zhi: "寅" }, hour: { gan: "庚", zhi: "午" } } as any);
    expect(r2.shengong.dizhi).toBe("申");
    const r3 = calculateTaiGong({ ...CHART, month: { gan: "丙", zhi: "寅" }, hour: { gan: "庚", zhi: "子" } } as any);
    expect(r3.shengong.dizhi).toBe("寅");
  });
});
