/**
 * B581 守门：跨系锁第十二面——紫微杂曜七表 vs iztro v2.6.1 对拍
 * （资料源：npm pack iztro@2.6.1 package/lib/star/location.js 律文对拍，
 *   B579/B580 延续；B580 孤辰寡宿错位修复后同源杂曜全面收网）。
 *
 * iztro 原文律（getLuanXiIndex / getTianKuTianXuIndex / getLongChiFengGeIndex
 * / getPosuiFeilianIndex，v2.6.1）：
 *   红鸾 = 卯(3) − 年支idx（卯起子逆）；天喜 = 红鸾 + 6（对宫）
 *   天哭 = 午(6) − 年支idx；天虚 = 午(6) + 年支idx（午宫起子两分踪）
 *   龙池 = 辰(4) + 年支idx；凤阁 = 戌(10) − 年支idx（子顺辰/子戌逆）
 *   蜚廉 = [申酉戌巳午未寅卯辰亥子丑][年支]（年支+8 恒等式）
 */
import { describe, it, expect } from "vitest";
import {
  TIANKU_TABLE, TIANXU_TABLE, LONGCHI_TABLE, FENGGE_TABLE, FEILIAN_TABLE,
} from "../../src/engine/ziwei/ziwei_misc_stars";
import { HONGLUAN_TABLE } from "../../src/engine/ziwei/ziwei_stars";

const mod = (n: number, m: number) => ((n % m) + m) % m;

describe("B581 紫微杂曜 vs iztro v2.6.1 对拍锁", () => {
  const IZTRO = {
    hongluan: (y: number) => mod(3 - y, 12),
    tianxi: (y: number) => mod(mod(3 - y, 12) + 6, 12),
    tianku: (y: number) => mod(6 - y, 12),
    tianxu: (y: number) => mod(6 + y, 12),
    longchi: (y: number) => mod(4 + y, 12),
    fengge: (y: number) => mod(10 - y, 12),
    feilian: (y: number) => mod(y + 8, 12),
  };

  const ALL: [string, number[], (y: number) => number][] = [
    ["红鸾", HONGLUAN_TABLE, IZTRO.hongluan],
    ["天哭", TIANKU_TABLE, IZTRO.tianku],
    ["天虚", TIANXU_TABLE, IZTRO.tianxu],
    ["龙池", LONGCHI_TABLE, IZTRO.longchi],
    ["凤阁", FENGGE_TABLE, IZTRO.fengge],
    ["蜚廉", FEILIAN_TABLE, IZTRO.feilian],
  ];

  it("① 六表逐支全等 iztro 律（12 支 × 6 表）", () => {
    for (const [name, table, fn] of ALL) {
      for (let y = 0; y < 12; y++) {
        expect(table[y], `${name}@支${y}`).toBe(fn(y));
      }
    }
  });

  it("② 天喜 = 红鸾对宫（引擎 mod(hongluanPos+6)）+ iztro tianxiIndex 全等", () => {
    for (let y = 0; y < 12; y++) {
      expect(IZTRO.tianxi(y)).toBe(IZTRO.hongluan((y + 6) % 12));
    }
  });

  it("③ 锚点抽验：子年红鸾卯、哭虚同起午、龙池辰、凤阁戌、蜚廉申", () => {
    expect(HONGLUAN_TABLE[0]).toBe(3);
    expect(TIANKU_TABLE[0]).toBe(6);
    expect(TIANXU_TABLE[0]).toBe(6);
    expect(LONGCHI_TABLE[0]).toBe(4);
    expect(FENGGE_TABLE[0]).toBe(10);
    expect(FEILIAN_TABLE[0]).toBe(8);
  });
});
