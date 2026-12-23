/**
 * B594 守门：七政昼夜判据升级天文地平主源（太阳高度角）
 *
 * 真 bug（语义/口径类）：determineDayNight 固定地方钟面 6-18 且收经纬度参数不使用——
 * 昼夜分盘（果老「昼生忌火罗，夜生忌土计」；昼夜庙乐）应以太阳在地平线上/下为界，
 * 依出生地经纬+时刻计算。固定钟面在乌鲁木齐（地方时 −2h）/高纬（夏季极昼）可错判。
 *
 * 修复：generateAstroChart 主源改 calculateSolarAltitude（λ→δ/RA→GMST/LST→时角→高度角，
 * Meeus 标准式）> −0.833°（含大气折射的天文日出定义）为昼；determineDayNight 保留回退。
 */
import { describe, it, expect } from "vitest";
import { calculateSolarAltitude } from "../../src/engine/astro_ephemeris.ts";
import { getJulianDayFromUtc, getUtcFromLocal } from "../../src/engine/astro_ephemeris.ts";
import { generateAstroChart } from "../../src/engine/processor_natal.ts";

describe("B594 太阳高度角与昼夜天文判据", () => {
  it("北京正午/子夜回归锚：2000-01-01 04:00 UTC（北京午前）>0°昼；16:00 UTC（子夜前）<0°夜", () => {
    // 北京 116.4E：04:00 UTC = 12:00 北京时，太阳时角近 0 → 高度 ~27°
    const jdNoon = getJulianDayFromUtc(new Date(Date.UTC(2000, 0, 1, 4, 0, 0)));
    const altNoon = calculateSolarAltitude(jdNoon, 116.4, 39.9);
    expect(altNoon).toBeGreaterThan(20);
    // 16:00 UTC = 00:00 北京时 → 深夜，高度 ~ -70°
    const jdMid = getJulianDayFromUtc(new Date(Date.UTC(2000, 0, 1, 16, 0, 0)));
    const altMid = calculateSolarAltitude(jdMid, 116.4, 39.9);
    expect(altMid).toBeLessThan(-60);
  });

  it("极昼锚：特罗姆瑟 2000-06-21 00:00 UTC（当地子夜）太阳仍在地平线上（>0°）——旧 6-18 钟面误判夜", () => {
    const jd = getJulianDayFromUtc(new Date(Date.UTC(2000, 5, 21, 0, 0, 0)));
    const alt = calculateSolarAltitude(jd, 18.96, 69.65);
    expect(alt).toBeGreaterThan(0);
  });

  it("经度差锚：乌鲁木齐 2000-01-01 00:30 UTC（北京时 08:30，地方太阳时 ~06:21）冬季太阳仍在地平线下（<−10°）——旧钟面 6-18 误判昼", () => {
    const jd = getJulianDayFromUtc(new Date(Date.UTC(2000, 0, 1, 0, 30, 0)));
    const alt = calculateSolarAltitude(jd, 87.62, 43.83);
    expect(alt).toBeLessThan(-10);
  });

  it("generateAstroChart 接线：乌鲁木齐冬季 08:30 北京时 isDaytime=false（旧规则误 true）", () => {
    const chart = generateAstroChart(
      "2000-01-01T08:30:00",
      87.62, 43.83,
      {},
      "Asia/Shanghai",
      "男"
    );
    expect(typeof chart.isDaytime).toBe("boolean");
    expect(chart.isDaytime).toBe(false);
    // 同时刻北京（116.4E）地方太阳时 ~08:16，冬至后日出 ~07:35 → 日已在地平线上（~+8°）→ 昼；
    // 同钟面异经度昼夜不同，正是天文地平判据（依经纬）优于固定钟面的直接体现
    const chartBj = generateAstroChart(
      "2000-01-01T08:30:00",
      116.4, 39.9,
      {},
      "Asia/Shanghai",
      "男"
    );
    expect(chartBj.isDaytime).toBe(true);
  });
});
