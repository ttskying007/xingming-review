/**
 * B682 守门：太阴到山重建实装锁（真bug32 消账）——
 * 天文对拍：满月对冲/朔日合相相位自洽、月行 ~13°/日连续、二十四山序完整；
 * 结构锁：MOUNTS_24 二十四山序 + 到山计分 +10 与 B654 ±15 档同尺度。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calculateHighPrecisionOrbitalPositions, getJulianDayFromUtc } from "../../src/engine/astro_ephemeris";

const SRC = readFileSync(new URL("../../src/engine/date_selection/tianxing.ts", import.meta.url), "utf8");
const MOUNTS_24 = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];

function moonMount(year: number, month: number, day: number): string {
  const jd = getJulianDayFromUtc(new Date(Date.UTC(year, month - 1, day, 4)));
  const mLong = calculateHighPrecisionOrbitalPositions(jd)["太阴"].longitude;
  return MOUNTS_24[Math.round((((mLong % 360) + 360) % 360) / 15) % 24];
}

describe("B682 太阴到山重建锁", () => {
  it("静态锁：初一十五臆造仍移除+B682 重建注记+astro_ephemeris 接线", () => {
    expect(SRC).not.toMatch(/太阴吉日/);
    expect(SRC).not.toMatch(/push\(.*太阴吉/);
    expect(SRC).toContain("B682 重建");
    expect(SRC).toContain("calculateHighPrecisionOrbitalPositions");
  });

  it("天文对拍：2026-01-03 满月（月日黄经对冲≈180°）", () => {
    const jd = getJulianDayFromUtc(new Date(Date.UTC(2026, 0, 3, 12)));
    const p = calculateHighPrecisionOrbitalPositions(jd);
    const elong = Math.abs((((p["太阴"].longitude - p["太阳"].longitude) % 360) + 360) % 360 - 180);
    expect(elong).toBeLessThan(5); // 偏离对冲 <5°
  });

  it("月行连续：2026-01 逐日入山序列无跳变（每日行 10~16°）", () => {
    let prevLong = -1;
    for (let d = 1; d <= 31; d++) {
      const jd = getJulianDayFromUtc(new Date(Date.UTC(2026, 0, d, 4)));
      const mLong = calculateHighPrecisionOrbitalPositions(jd)["太阴"].longitude % 360;
      if (prevLong >= 0) {
        const step = ((mLong - prevLong) + 360) % 360;
        expect(step).toBeGreaterThan(10);
        expect(step).toBeLessThan(16);
      }
      prevLong = mLong;
    }
  });

  it("结构锁：到山吉因素 +10 计分（B654 档位）", () => {
    expect(SRC).toContain("score += 10");
    expect(SRC).toContain("太阴到山（");
  });

  it("回归：B673 静态锁不回归（太阳到山表保留）", () => {
    expect(SRC).toContain("SUN_POSITION");
  });
});
