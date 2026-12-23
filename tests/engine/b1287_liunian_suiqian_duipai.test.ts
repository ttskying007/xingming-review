/**
 * B1287 流年岁前十二星对拍锁
 *
 * 语证：《紫微斗数全书》卷二安流年岁前诸星诀（B232 三源互证）：
 * 「太岁一年一替换，岁前首先是晦气，丧门贯索及官符，小耗大耗龙德继，
 * 白虎天德连吊客，病符居后须当记」——岁建在流年支本位顺行；
 * iztro v2.6.1 getYearly12 同律（B581 转录体例）。
 * 四飞星诀自洽：丧门=太岁+2、官符=+4、白虎=+8、吊客=+10。
 */
import { describe, it, expect } from "vitest";
import { calcLiuNianSuiqian } from "../../src/engine/ziwei/ziwei_transit";
import { SUIQIAN_STARS } from "../../src/engine/ziwei/ziwei_misc_stars";
import { DIZHI_INDEX } from "../../src/engine/ziwei/ziwei_stars";

describe("B1287 流年岁前十二星", () => {
  it("子年：岁建子(0)起顺行，四飞星诀自洽", () => {
    const r = calcLiuNianSuiqian("子");
    expect(r["岁建"]).toBe(0);
    expect(r["晦气"]).toBe(1);
    expect(r["丧门"]).toBe(2);
    expect(r["贯索"]).toBe(3);
    expect(r["官符"]).toBe(4);
    expect(r["小耗"]).toBe(5);
    expect(r["大耗"]).toBe(6);
    expect(r["龙德"]).toBe(7);
    expect(r["白虎"]).toBe(8);
    expect(r["天德"]).toBe(9);
    expect(r["吊客"]).toBe(10);
    expect(r["病符"]).toBe(11);
    // 四飞星诀：丧门+2/官符+4/白虎+8/吊客+10 相对岁建
    expect(r["丧门"] - r["岁建"]).toBe(2);
    expect(r["官符"] - r["岁建"]).toBe(4);
    expect(r["白虎"] - r["岁建"]).toBe(8);
    expect(r["吊客"] - r["岁建"]).toBe(10);
  });

  it("午年：岁建午(6)起顺行", () => {
    const r = calcLiuNianSuiqian("午");
    expect(r["岁建"]).toBe(6);
    expect(r["晦气"]).toBe(7);
    expect(r["病符"]).toBe(5);
  });

  it("十二支全扫：岁建=流年支本位、满十二宫不重叠", () => {
    for (const zhi of Object.keys(DIZHI_INDEX)) {
      const r = calcLiuNianSuiqian(zhi);
      expect(r["岁建"], zhi).toBe(DIZHI_INDEX[zhi]);
      const idxs = SUIQIAN_STARS.map((s) => r[s]).sort((a, b) => a - b);
      expect(new Set(idxs).size).toBe(12);
      expect(new Set(idxs)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
      // 顺行：晦气=岁建+1
      expect((r["晦气"] - r["岁建"] + 12) % 12).toBe(1);
    }
  });
});
