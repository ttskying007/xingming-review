/**
 * B604 守门：日旬空对拍 lunar-typescript（寿星历）+ 旬序锚
 *
 * 对拍（B604）：1900-2100 每 7 天抽样 10432 次，getGanzhiEmpty vs
 * LT Lunar.getDayXunKong 按地支序归一化后真分歧 0 次。
 * （注：本库 getGanzhiEmpty 输出顺序与地支自然序不同属实现细节，集合一致。）
 */
import { describe, expect, it } from "vitest";
import { getGanzhiDayIndex, getGanzhiEmpty } from "../../src/engine/bazi/bazi_engine.ts";

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";

describe("B604 日旬空对拍守门", () => {
  const cases: [number, number, number, string[]][] = [
    [1900, 1, 31, ["寅", "卯"]],  // 甲辰日 甲辰旬
    [1949, 10, 1, ["戌", "亥"]],  // 甲子日 甲子旬
    [2000, 1, 1, ["子", "丑"]],   // 戊午日 甲寅旬
    [1900, 2, 14, ["子", "丑"]],  // 戊午日同旬
  ];
  for (const [y, m, d, expected] of cases) {
    it(`${y}-${m}-${d} 日旬空`, () => {
      const idx = getGanzhiDayIndex(y, m, d, 0);
      const gz = GAN[idx % 10] + ZHI[idx % 12];
      const kw = (getGanzhiEmpty(gz[0], gz[1]) as unknown as string[])
        .map(s => ZHI.indexOf(s)).sort((a, b) => a - b).map(i => ZHI[i]);
      expect(kw).toEqual(expected);
    });
  }
});
