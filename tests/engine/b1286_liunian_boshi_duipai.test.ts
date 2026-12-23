/**
 * B1286 流年博士十二神对拍锁
 *
 * 语证：通行《紫微斗数全书·安博士十二神》——博士从流年禄存宫起，
 * 「博士力士青龙续，小耗将军及奏书，蜚廉喜神病符录，天耗伏兵至宫府」；
 * 阳男阴女顺行、阴男阳女逆行。与本命层 B231（ziwei_boshi_duipai.test.ts）同法，
 * 流年层仅以流年干替换生年干重排（B1274 遗留待办闭环）。
 */
import { describe, it, expect } from "vitest";
import { calcLiuNianBoshi } from "../../src/engine/ziwei/ziwei_transit";
import { BOSHI_START, BOSHI_STARS } from "../../src/engine/ziwei/ziwei_misc_stars";
import { GAN_YINYANG } from "../../src/engine/ziwei/ziwei_stars";

describe("B1286 流年博士十二神", () => {
  it("甲年男命：禄存寅(2)起博士顺行十二星", () => {
    const r = calcLiuNianBoshi("甲", "male");
    expect(r["博士"]).toBe(2); // 甲禄在寅
    BOSHI_STARS.forEach((s, i) => expect(r[s]).toBe((2 + i) % 12));
  });

  it("乙年女命：禄存卯(3)起博士顺行（阴女顺）", () => {
    const r = calcLiuNianBoshi("乙", "female");
    expect(r["博士"]).toBe(3);
    expect(r["力士"]).toBe(4);
    expect(r["官府"]).toBe((3 + 11) % 12);
  });

  it("乙年男命：逆行（阴男逆）——博士卯(3)起逆排", () => {
    const r = calcLiuNianBoshi("乙", "male");
    expect(r["博士"]).toBe(3);
    expect(r["力士"]).toBe(2); // 逆行
    expect(r["官府"]).toBe((3 - 11 + 12) % 12);
  });

  it("庚年女命：禄存申(8)起逆行（阳女逆）", () => {
    const r = calcLiuNianBoshi("庚", "female");
    expect(r["博士"]).toBe(8);
    expect(r["力士"]).toBe(7);
  });

  it("十干全排：博士起点=该干禄存位（BOSHI_START）", () => {
    const luv: Record<string, number> = {
      甲: 2, 乙: 3, 丙: 5, 丁: 6, 戊: 5, 己: 6, 庚: 8, 辛: 9, 壬: 11, 癸: 0,
    };
    for (const gan of Object.keys(BOSHI_START)) {
      for (const gender of ["male", "female"] as const) {
        const r = calcLiuNianBoshi(gan, gender);
        expect(r["博士"], `${gan}${gender}`).toBe(luv[gan]);
        // 十二星互不重叠、占满十二宫
        const idxs = BOSHI_STARS.map((s) => r[s]).sort((a, b) => a - b);
        expect(new Set(idxs).size).toBe(12);
        expect(new Set(idxs)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
        // 顺逆与年干阴阳×性别一致
        const forward =
          (GAN_YINYANG[gan] === "阳" && gender === "male") ||
          (GAN_YINYANG[gan] === "阴" && gender === "female");
        const delta = (r["力士"] - r["博士"] + 12) % 12;
        expect(delta).toBe(forward ? 1 : 11);
      }
    }
  });
});
