/**
 * B549 守门：七政全 20 标准算例结构不变量扫（B542/B548 结构面同构第三系）。
 *
 * 不变量（七政排盘结构约束，不钉分值）：
 * ①十一星（七政四余）齐且黄经 ∈ [0,360)、速度有限；
 * ②星曜归宫 palaceIndex ∈ 0-11、palaceName 与 index 对应、mansionDegree ∈ [0,30)；
 * ③十二宫齐（事项宫名唯一、index 一致、宫界 start<end 或跨界 wrap）、宫主星非空；
 * ④命宫/身宫地支与命度/身度宿名非空；
 * ⑤昼夜判定为布尔、儒略日为有限数。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { generateAstroChart } from "../../src/engine/processor_natal";

const ELEVEN = ["太阳", "太阴", "火星", "水星", "木星", "金星", "土星", "罗睺", "计都", "紫气", "月孛"];
// 果老宫界约定（locatePalaceAndMansion 同源）：宫索引 = floor(黄经/30)，index0=戌
// （黄经 0°春分点起戌宫，逆地支序顺黄经——B396 宫映射为绝对黄经框架直配）
const BRANCH_ORDER = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];
const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const EPS = 1e-9;

describe("B549 七政结构不变量全算例扫", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：七政星盘结构完整`, () => {
      const chart = generateAstroChart(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        {},
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );

      // ⑤ 基础域
      expect(Number.isFinite(chart.jd), `${c.id} 儒日有限`).toBe(true);
      expect(typeof chart.isDaytime, `${c.id} 昼夜判定`).toBe("boolean");

      // ① 十一星齐、黄经域
      for (const name of ELEVEN) {
        const s = chart.stars[name];
        expect(s, `${c.id} 星 ${name} 应产出`).toBeTruthy();
        expect(s.longitude, `${c.id} ${name} 黄经下界`).toBeGreaterThanOrEqual(-EPS);
        expect(s.longitude, `${c.id} ${name} 黄经上界`).toBeLessThanOrEqual(360 + EPS);
        expect(Number.isFinite(s.speed), `${c.id} ${name} 速度有限`).toBe(true);
        expect(s.isRetrograde, `${c.id} ${name} 逆行标记与速度符号一致`).toBe(s.speed < 0);
      }

      // ② 归宫与宿度
      for (const name of ELEVEN) {
        const s = chart.stars[name];
        expect(s.palaceIndex, `${c.id} ${name} 宫域`).toBeGreaterThanOrEqual(0);
        expect(s.palaceIndex, `${c.id} ${name} 宫域上界`).toBeLessThanOrEqual(11);
        expect(s.palaceName, `${c.id} ${name} 宫名对应（戌首逆序约定）`).toBe(BRANCH_ORDER[s.palaceIndex]);
        expect(s.mansionName, `${c.id} ${name} 宿名非空`).toBeTruthy();
        expect(s.mansionDegree, `${c.id} ${name} 黄经域二查`).toBeGreaterThanOrEqual(-EPS);
        expect(s.mansionDegree, `${c.id} ${name} 黄经域二查上界`).toBeLessThanOrEqual(360 + EPS);
        expect((s as any).mansionDegreeIn宿 ?? null, `${c.id} ${name} 宿内度字段应存在`).toBeTruthy();
        expect((s as any).mansionDegreeIn宿, `${c.id} ${name} 宿内度域`).toBeGreaterThanOrEqual(-EPS);
        expect((s as any).mansionDegreeIn宿, `${c.id} ${name} 宿内度域上界`).toBeLessThanOrEqual(30 + EPS);
      }

      // ③ 十二宫齐
      const palaceEntries = Object.values(chart.palaces);
      expect(palaceEntries, `${c.id} 十二宫齐`).toHaveLength(12);
      const palaceNames = palaceEntries.map(p => p.name);
      expect(new Set(palaceNames).size, `${c.id} 十二事项宫名唯一`).toBe(12);
      expect(new Set(palaceEntries.map(p => p.index)).size, `${c.id} 十二宫 index 唯一`).toBe(12);
      palaceEntries.forEach((p, i) => {
        expect(p.rulerStar, `${c.id} 宫${i} 宫主星非空`).toBeTruthy();
        const span = p.endLongitude - p.startLongitude;
        const normSpan = span <= 0 ? span + 360 : span;
        expect(Math.abs(normSpan - 30), `${c.id} 宫${i} 宫界跨度 30°`).toBeLessThanOrEqual(0.5 + EPS);
      });

      // ④ 命宫/身宫
      expect(chart.mingGongName, `${c.id} 命宫地支非空`).toBeTruthy();
      expect(DIZHI, `${c.id} 命宫地支合法`).toContain(chart.mingGongName);
      expect(chart.shenGongName, `${c.id} 身宫地支非空`).toBeTruthy();
      expect(DIZHI, `${c.id} 身宫地支合法`).toContain(chart.shenGongName);
      expect(chart.mingDuName, `${c.id} 命度宿名非空`).toBeTruthy();
      expect(chart.shenDuName, `${c.id} 身度宿名非空`).toBeTruthy();
    }, 300_000); // 星历计算并发下超 30s 默认超时（B531 同源教训）
  }
});
