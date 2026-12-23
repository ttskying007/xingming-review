/**
 * B1289 流年将前十二星对拍锁
 *
 * 语证：通行《紫微斗数全书》安流年将前诸星——将星起流年支三合局旺支
 * （申子辰→子，巳酉丑→酉，寅午戌→午，亥卯未→卯）顺行；与本命层
 * （ziwei_engine 将前段，生年支起）同法，仅以流年支替换生年支。
 */
import { describe, it, expect } from "vitest";
import { calcLiuNianJiangqian } from "../../src/engine/ziwei/ziwei_transit";
import { LIUNIAN_JIANGQIAN_STARS, JIANGXING_START } from "../../src/engine/ziwei/ziwei_misc_stars";
import { DIZHI_INDEX } from "../../src/engine/ziwei/ziwei_stars";

// 流年支三合局组：0=申子辰(旺子), 1=巳酉丑(旺酉), 2=寅午戌(旺午), 3=亥卯未(旺卯)
const SANHE_GROUP: Record<string, number> = {
  子: 0, 申: 0, 辰: 0,
  酉: 1, 巳: 1, 丑: 1,
  午: 2, 寅: 2, 戌: 2,
  卯: 3, 亥: 3, 未: 3,
};

describe("B1289 流年将前十二星", () => {
  it("子年：将星子(0)起顺行（申子辰旺子）", () => {
    const r = calcLiuNianJiangqian("子");
    expect(r["将星"]).toBe(0);
    expect(r["攀鞍"]).toBe(1);
    expect(r["岁驿"]).toBe(2);
    expect(r["亡神"]).toBe(11);
  });

  it("午年：将星午(6)起顺行（寅午戌旺午）", () => {
    const r = calcLiuNianJiangqian("午");
    expect(r["将星"]).toBe(6);
    expect(r["劫煞"]).toBe(11); // 将星+5（寅午戌劫煞=亥）
  });

  it("酉年：将星酉(9)起顺行（巳酉丑旺酉）", () => {
    const r = calcLiuNianJiangqian("酉");
    expect(r["将星"]).toBe(9);
    expect(r["攀鞍"]).toBe(10);
  });

  it("十二支全扫：将星=三合局旺支、满十二宫不重叠、顺行", () => {
    for (const zhi of Object.keys(DIZHI_INDEX)) {
      const r = calcLiuNianJiangqian(zhi);
      const expectStart = JIANGXING_START[SANHE_GROUP[zhi]];
      expect(r["将星"], zhi).toBe(expectStart);
      const idxs = LIUNIAN_JIANGQIAN_STARS.map((s) => r[s]).sort((a, b) => a - b);
      expect(new Set(idxs).size).toBe(12);
      expect(new Set(idxs)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
      expect((r["攀鞍"] - r["将星"] + 12) % 12).toBe(1);
    }
  });
});
