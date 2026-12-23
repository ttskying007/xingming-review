/**
 * B602 守门：节气时刻引擎对拍（lunar-typescript 1.8.6 寿星天文历权威源）
 *
 * 背景：B601 用 npm pack 抓取 lunar-typescript（寿星历）后，对 1900-2100 立春/冬至
 * 全量 400 次 + 24 节气全谱抽样 460 次与 findSolarLongitudeEpochUtc（Moshier 太阳
 * 黄经求根）对拍：>30min 分歧 0 次，最大 13min（寿星历标称精度内）。本测试锁部分
 * 锚点防 ephemeris/求根器未来改动回归。
 *
 * 口径：节气时刻 = 太阳视黄经到达特定值的瞬间（UTC），北京时间对拍表 LT 值为硬编码锚。
 */
import { describe, expect, it } from "vitest";
import { findSolarLongitudeEpochUtc } from "../../src/engine/astro_ephemeris.ts";

/** LT（寿星历）北京时间锚 → 允差 30min */
const ANCHORS: { y: number; deg: number; approxM: number; approxD: number; ltBj: string }[] = [
  { y: 1901, deg: 315, approxM: 1, approxD: 4, ltBj: "1901-02-04 19:39" }, // 立春
  { y: 1950, deg: 315, approxM: 1, approxD: 4, ltBj: "1950-02-04 17:20" }, // 立春
  { y: 2000, deg: 315, approxM: 1, approxD: 4, ltBj: "2000-02-04 20:40" }, // 立春
  { y: 2060, deg: 315, approxM: 1, approxD: 4, ltBj: "2060-02-04 10:08" }, // 立春
  { y: 1950, deg: 270, approxM: 11, approxD: 18, ltBj: "1950-12-22 18:13" }, // 冬至
  { y: 1980, deg: 90, approxM: 5, approxD: 11, ltBj: "1980-06-21 13:47" }, // 夏至
  { y: 2000, deg: 180, approxM: 8, approxD: 13, ltBj: "2000-09-23 01:27" }, // 秋分
];

describe("B602 节气时刻对拍守门", () => {
  for (const a of ANCHORS) {
    it(`${a.y} ${a.deg}° 节气时刻 vs 寿星历锚（±30min）`, () => {
      const m = a.ltBj.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/)!;
      const ltMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 8 * 3600e3;
      const repo = findSolarLongitudeEpochUtc(a.deg, new Date(Date.UTC(a.y, a.approxM, a.approxD)));
      const diffMin = Math.abs(repo.getTime() - ltMs) / 60000;
      expect(diffMin).toBeLessThan(30);
    });
  }
});
