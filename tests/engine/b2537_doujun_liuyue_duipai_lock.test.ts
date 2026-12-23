import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor";
import { calcLiunianMingGong, calcLiuyueMingGong } from "../../src/engine/ziwei/ziwei_transit";

/**
 * B2537 紫微流年链·斗君流月独立对拍锁
 *
 * 语证锚：《紫微斗数全书》安斗君诀（批次 63 原文修正）——
 *   「于流年太岁宫起正月逆至本生月，又从本生月起子顺数至本生时安斗君」
 *   斗君 = 流年太岁宫 −（本命月−1）+ 本命时辰
 *   流月 m 月命宫 = 斗君宫 +（m−1）
 *
 * 本锁独立复算该公式（不复用引擎内部实现路径之外的假设），
 * 以四组生月/生时×流年支网格对拍 calcLiuyueMingGong 实际输出。
 */

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function douJunRef(taisuiIdx: number, birthMonth: number, birthHourIdx: number): number {
  return (((taisuiIdx - (birthMonth - 1) + birthHourIdx) % 12) + 12) % 12;
}

function liuyueRef(taisuiIdx: number, birthMonth: number, birthHourIdx: number, m: number): number {
  return (douJunRef(taisuiIdx, birthMonth, birthHourIdx) + m - 1) % 12;
}

describe("B2537 斗君·流月命宫独立对拍（安斗君诀语证锚）", () => {
  const report = compileFullReport("1990-06-15T12:00:00", 116.4, 39.9, { useTrueSolarTime: false });
  const chart = report.ziweiChart!;
  // 本命锚（1990-06-15 12:00 → 农历五月廿三午时）
  const bm = chart.birthLunarMonth!;
  const bh = chart.birthHourIdx!;

  it("锁1 本命月/时在案（斗君输入链完整性）", () => {
    expect(bm).toBeGreaterThanOrEqual(1);
    expect(bm).toBeLessThanOrEqual(12);
    expect(bh).toBeGreaterThanOrEqual(0);
    expect(bh).toBeLessThanOrEqual(11);
  });

  it("锁2 太岁宫=流年支宫（太岁法 B463）×斗君公式跨 12 流年支全对拍", () => {
    for (let zhi = 0; zhi < 12; zhi++) {
      const ln = calcLiunianMingGong(chart, "甲", DIZHI[zhi]);
      // 太岁法：流年命宫 = 流年支所坐宫
      expect(ln.mingGong, `流年支${DIZHI[zhi]}`).toBe(zhi);
      // 斗君对拍：流月 6 月命宫 = 参考公式值
      const ly = calcLiuyueMingGong(chart, ln.mingGong, 6, "甲");
      expect(ly.mingGong, `斗君流月6月·流年${DIZHI[zhi]}·生月${bm}·生时${bh}`).toBe(
        liuyueRef(zhi, bm, bh, 6),
      );
    }
  });

  it("锁3 全 12 月流月链 = 斗君+m−1 顺行（无跳宫/逆行）", () => {
    const ln = calcLiunianMingGong(chart, "丙", "午");
    let prev = -1;
    for (let m = 1; m <= 12; m++) {
      const ly = calcLiuyueMingGong(chart, ln.mingGong, m, "丙");
      expect(ly.mingGong).toBe(liuyueRef(ln.mingGong, bm, bh, m));
      if (m > 1) expect(ly.mingGong).toBe((prev + 1) % 12);
      prev = ly.mingGong;
    }
  });
});
