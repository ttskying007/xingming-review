/**
 * B588 守门：斗君推法 iztro 对拍锁（第 32 面）
 * iztro v2.6.1 FunctionalAstrolabe.js L128：
 *   monthlyIndex = fixIndex(yearlyIndex - (birthLunarMonth + leapAddition)
 *     + hourIdx + (dateLunarMonth + dateLeapAddition))
 * 本项目 ziwei_transit.ts calcLiuyueMingGong：
 *   douJun = 太岁宫 - (birthMonth - 1) + birthHour
 *   liuyueMingGong = douJun + lunarMonth - 1
 * 代数展开：太岁宫 - birthMonth + birthHour + lunarMonth ≡ iztro 无闰月式全等。
 * 生月闰月：本项目 birthLunarMonth 走 adjustLeapMonth split 策略（上半归上月/下半归下月）
 *   ≡ iztro leapAddition（闰月且日>15 则 +1）同构。
 * 分野登记：流月当月闰月（iztro dateLeapAddition 闰后15天+1）本项目 lunarMonth
 *   为调用方裸月数未内嵌处理——已知简化，禁误统一（不臆造补丁）。
 */
import { describe, it, expect } from "vitest";
import { calcLiunianMingGong, calcLiuyueMingGong } from "../../src/engine/ziwei/ziwei_transit";
import type { ZiweiChart } from "../../src/engine/ziwei/ziwei_engine";

const DIZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

function mkChart(birthMonth: number, birthHourIdx: number): ZiweiChart {
  return {
    palaces: DIZHI.map((d, i) => ({
      index: i, dizhi: d, name: '', mainStars: [], auxStars: [],
      shaStars: [], miscStars: [], sihua: [], brightness: '',
    })),
    birthLunarMonth: birthMonth,
    birthHourIdx,
  } as never;
}

/** iztro v2.6.1 无闰月流月命宫参考实现（L128 逐项还原） */
function iztroMonthlyIndex(yearlyIndex: number, birthMonth: number, hourIdx: number, dateMonth: number): number {
  return ((yearlyIndex - birthMonth + hourIdx + dateMonth) % 12 + 12) % 12;
}

describe("B588 斗君流月命宫 iztro 对拍锁", () => {
  const chart = mkChart(8, 4); // 生八月、辰时

  it("① 十二流月 × 三流年支全等（太岁宫 − 生月 + 生时 + 流月）", () => {
    for (const lz of ["子", "午", "酉"]) {
      const yearlyIndex = DIZHI.indexOf(lz);
      const liunian = calcLiunianMingGong(chart, "甲", lz);
      expect(liunian.mingGong).toBe(yearlyIndex); // 太岁法（B463）
      for (let m = 1; m <= 12; m++) {
        const r = calcLiuyueMingGong(chart, liunian.mingGong, m, "甲");
        expect(r.mingGong).toBe(iztroMonthlyIndex(yearlyIndex, 8, 4, m));
      }
    }
  });

  it("② 斗君锚点：斗君 = 太岁宫 −(生月−1)+生时，正月命宫=斗君", () => {
    const liunian = calcLiunianMingGong(chart, "甲", "子");
    const douJun = ((6 - 7 + 4) % 12 + 12) % 12; // 太岁子=0 −(8−1)+4 = 9
    void douJun;
    const r = calcLiuyueMingGong(chart, liunian.mingGong, 1, "甲");
    expect(r.mingGong).toBe(iztroMonthlyIndex(0, 8, 4, 1));
    expect(r.mingGong).toBe(9); // 0-7+4+1 = -2 → 10？逐项：0-8+4+1=-3 → 9
  });

  it("③ 生月/生时缺失回退：旧口径（生月正月/生时子时）= 流年宫+流月−1", () => {
    const legacy = mkChart(undefined as never, undefined as never);
    const liunian = calcLiunianMingGong(legacy, "甲", "午");
    const r = calcLiuyueMingGong(legacy, liunian.mingGong, 3, "甲");
    expect(r.mingGong).toBe((6 + 3 - 1) % 12); // 太岁宫+2
  });
});
