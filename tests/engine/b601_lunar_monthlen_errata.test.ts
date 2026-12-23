/**
 * B601 守门：LUNAR_INFO 农历月长勘误（1933/1996/2060 三年 8 个月朔望月长度错 1 天）
 *
 * 背景：jjonline/calendar.js 数据表转录误差——农历 1933（闰五月 29→30、六月 30→29）、
 * 农历 1996（五月 29→30、六月 30→29、七月 29→30、八月 30→29）、农历 2060（三月 30→29、
 * 四月 29→30）。天文仲裁：本库 Moshier 高精度月行朔日判定（B594 同源已验证 <0.1°）
 * 与寿星天文历（lunar-typescript 1.8.6）双源一致。
 *
 * 影响：受影响出生日（公历 1933-07-21~08-20、1996-07-15~08-13、1996-09-12~10-11、
 * 2060-04-30~05-29 附近）紫微/邵子/铁板农历输入错一天 → 安星/条文全链失真。
 * 修复后：1900-2100 全量 73018 天逐日对拍 0 分歧、2473 个朔望月长度全等。
 */
import { describe, expect, it } from "vitest";
import { solarToLunarAccurate } from "../../src/engine/utils/lunar_calendar.ts";

describe("B601 LUNAR_INFO 月长勘误守门", () => {
  it("1933：闰五月 30 天（07-22=闰五月三十）、六月初一=07-23（朔 00:02 BJT）", () => {
    const d1 = solarToLunarAccurate(new Date(1933, 6, 21, 12));
    expect([d1.year, d1.month, d1.day, d1.isLeap]).toEqual([1933, 5, 29, true]);
    const d2 = solarToLunarAccurate(new Date(1933, 6, 22, 12));
    expect([d2.year, d2.month, d2.day, d2.isLeap]).toEqual([1933, 5, 30, true]);
    const d3 = solarToLunarAccurate(new Date(1933, 6, 23, 12));
    expect([d3.year, d3.month, d3.day, d3.isLeap]).toEqual([1933, 6, 1, false]);
  });

  it("农历 1996：五月 30 天（07-15=五月三十）、六月初一=07-16（朔 00:13 BJT）", () => {
    const d1 = solarToLunarAccurate(new Date(1996, 6, 15, 12));
    expect([d1.year, d1.month, d1.day]).toEqual([1996, 5, 30]);
    const d2 = solarToLunarAccurate(new Date(1996, 6, 16, 12));
    expect([d2.year, d2.month, d2.day]).toEqual([1996, 6, 1]);
  });

  it("农历 1996：七月初一=08-14、八月初一=09-13（朔 07:07 BJT）、八月初一非 09-12", () => {
    const d1 = solarToLunarAccurate(new Date(1996, 7, 14, 12));
    expect([d1.month, d1.day]).toEqual([7, 1]);
    const d2 = solarToLunarAccurate(new Date(1996, 8, 13, 12));
    expect([d2.month, d2.day]).toEqual([8, 1]);
    const d3 = solarToLunarAccurate(new Date(1996, 8, 12, 12));
    expect([d3.month, d3.day]).toEqual([7, 30]);
  });

  it("农历 2060：三月初一=04-01（三月 29 天）、四月初一=04-30（四月 30 天，朔 05-30 02:22 BJT）", () => {
    const d1 = solarToLunarAccurate(new Date(2060, 3, 1, 12));
    expect([d1.month, d1.day]).toEqual([3, 1]);
    const d2 = solarToLunarAccurate(new Date(2060, 3, 30, 12));
    expect([d2.month, d2.day]).toEqual([4, 1]);
    const d3 = solarToLunarAccurate(new Date(2060, 4, 29, 12));
    expect([d3.month, d3.day]).toEqual([4, 30]);
  });

  it("修复不破坏既有锚点：2020 闰四月（B597 判别锚）、1900 正月初一基准", () => {
    const a = solarToLunarAccurate(new Date(2020, 5, 15, 12));
    expect([a.year, a.month, a.day, a.isLeap]).toEqual([2020, 4, 24, true]);
    const b = solarToLunarAccurate(new Date(1900, 0, 31, 12));
    expect([b.year, b.month, b.day]).toEqual([1900, 1, 1]);
  });
});
