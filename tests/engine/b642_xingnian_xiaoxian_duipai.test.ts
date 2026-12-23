/**
 * B642 守门：果老行年小限实装锁
 *
 * 《星学大成》L1193-1195 逐字：「起于东出常为例，一宫一岁逆移之，交来每遇
 * 生日后，不问阴阳总若斯」+注「自一岁从命宫起逆行一年移一宫，遇生日即交也，
 * 不论男女皆同」——1 岁命宫、逆行一年一宫、不分阴阳男女。
 * 同名异法分野：紫微小限（性别起宫）另一体系不混装；阳九限宫序仅明文两宫登记待办。
 */
import { describe, expect, it } from "vitest";
import { calculateXingnianXiaoxian } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

describe("B642 行年小限锁：命宫起逆行一年一宫", () => {
  it("12 命宫 × 12 岁：age n = 命宫逆行 n-1 宫（不分阴阳）", () => {
    for (let m = 0; m < 12; m++) {
      // 1 岁必回命宫本位
      expect(calculateXingnianXiaoxian(DIZHI[m], 1), `1岁=${DIZHI[m]}`).toBe(DIZHI[m]);
      for (let a = 2; a <= 12; a++) {
        const want = DIZHI[((m - (a - 1)) % 12 + 12) % 12];
        expect(calculateXingnianXiaoxian(DIZHI[m], a), `${DIZHI[m]}命${a}岁逆${a - 1}`).toBe(want);
      }
      // 环绕：命丑 3 岁逆 2 = 子→丑→子(2岁)→亥(3岁)
      expect(calculateXingnianXiaoxian("丑", 2)).toBe("子");
      expect(calculateXingnianXiaoxian("丑", 3)).toBe("亥");
      // 大龄环绕：命子 13 岁 = 命子 1 岁
      expect(calculateXingnianXiaoxian("子", 13)).toBe("子");
    }
  });
});
