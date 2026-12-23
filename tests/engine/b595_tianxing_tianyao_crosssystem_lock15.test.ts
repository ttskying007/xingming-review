/**
 * B595 守门：跨系神煞锁第 15 面——天刑/天姚 qizheng ↔ ziwei 全月等值锁
 *
 * 《紫微斗数全书》卷一安天刑天姚星诀：「天刑从酉上起正月顺至本生月；天姚从丑上起正月顺至本生月」
 * （道藏本同证，B310 校勘）。两系实现：
 *  - qizheng  qizheng_liunian_helpers.getTianxingTianyao（支名，寅=0 正月起）
 *  - ziwei    ziwei_misc_stars.TIANXING_TABLE / TIANYAO_TABLE（number[]，月序 1-12 → 宫 idx）
 * 12 生月支逐一全等（防各自漂移）；与 qizheng_b310 / b276 单系对拍互证。
 */
import { describe, it, expect } from "vitest";
import { getTianxingTianyao } from "../../src/engine/qizheng/qizheng_liunian_helpers.ts";
import { TIANXING_TABLE, TIANYAO_TABLE } from "../../src/engine/ziwei/ziwei_misc_stars.ts";

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// 正月起寅：月序 m(1-12) → 生月支 BRANCHES[(m - 1 + 2) % 12]
const MONTH_BRANCH = (m: number) => BRANCHES[(m + 1) % 12];

describe("B595 天刑/天姚跨系锁15", () => {
  it("qizheng getTianxingTianyao ≡ ziwei TIANXING/TIANYAO_TABLE（12 月支全等）", () => {
    for (let m = 1; m <= 12; m++) {
      const mb = MONTH_BRANCH(m);
      const qz = getTianxingTianyao(mb);
      expect(qz.tianxing, `天刑[${mb}]`).toBe(BRANCHES[TIANXING_TABLE[m - 1]]);
      expect(qz.tianyao, `天姚[${mb}]`).toBe(BRANCHES[TIANYAO_TABLE[m - 1]]);
    }
    // 显式锚：正月生（寅）→ 天刑酉/天姚丑；八月生（酉）→ 天刑辰/天姚申
    expect(getTianxingTianyao("寅")).toEqual({ tianxing: "酉", tianyao: "丑" });
    expect(getTianxingTianyao("酉")).toEqual({ tianxing: "辰", tianyao: "申" });
  });
});
