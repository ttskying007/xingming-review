/**
 * B323 — 二十四节气/月界引擎（solar_terms.ts）红线基础设施锁定测试
 *
 * ★红线锚点（AGENTS/项目概念红线）：「年以立春换，月以十二节换」——
 * 八字月支以十二节（立春/惊蛰/清明/立夏/芒种/小暑/立秋/白露/寒露/立冬/
 * 大雪/小寒）为界，不以中气换。本库以太阳黄经 15° 步长定节气、
 * 立春 315° 起寅月（每节 +30° 推月）。
 *
 * 消费方：BirthInputForm.tsx（出生输入节气实时标注 getSolarTermForLongitude）。
 * 探针实证（B323）：24 节气黄经唯一无重、十二节边界全对（315=寅0、314.9=丑11）、
 * 环回正确（0°=春分、359.9→惊蛰）。
 */
import { describe, it, expect } from "vitest";
import {
  SOLAR_TERMS,
  getSolarTermForLongitude,
  getBaziMonthIndex,
} from "../../src/engine/bazi/solar_terms.ts";

describe("B323 二十四节气表完整性", () => {
  it("恰 24 节气、黄经 15° 步长唯一无重", () => {
    expect(SOLAR_TERMS.length).toBe(24);
    const lons = SOLAR_TERMS.map(t => t.longitude).sort((a, b) => a - b);
    expect(new Set(lons).size).toBe(24);
    for (let i = 1; i < lons.length; i++) {
      expect(lons[i] - lons[i - 1]).toBe(15);
    }
  });

  it("二分二至黄经锚定（天文口径：春分0/夏至90/秋分180/冬至270）", () => {
    const byName = Object.fromEntries(SOLAR_TERMS.map(t => [t.name, t.longitude]));
    expect(byName["春分"]).toBe(0);
    expect(byName["夏至"]).toBe(90);
    expect(byName["秋分"]).toBe(180);
    expect(byName["冬至"]).toBe(270);
    expect(byName["立春"]).toBe(315);
  });
});

describe("B323 月界红线：月以十二节换（立春315°起寅月）", () => {
  // 十二节 → 月支序（寅=0 … 丑=11）
  const NODES: [string, number, number][] = [
    ["立春", 315, 0], ["惊蛰", 345, 1], ["清明", 15, 2], ["立夏", 45, 3],
    ["芒种", 75, 4], ["小暑", 105, 5], ["立秋", 135, 6], ["白露", 165, 7],
    ["寒露", 195, 8], ["立冬", 225, 9], ["大雪", 255, 10], ["小寒", 285, 11],
  ];

  it("十二节边界即月支切换点（12 节全表）", () => {
    for (const [, lon, monthIdx] of NODES) {
      expect(getBaziMonthIndex(lon)).toBe(monthIdx);
    }
  });

  it("节内中点月支不变", () => {
    for (const [, lon, monthIdx] of NODES) {
      expect(getBaziMonthIndex((lon + 15) % 360)).toBe(monthIdx);
    }
  });

  it("节前一刻仍属上月（314.9°→丑11、344.9°→寅0）——红线「不以中气换月」", () => {
    expect(getBaziMonthIndex(314.9)).toBe(11);
    expect(getBaziMonthIndex(344.9)).toBe(0);
    expect(getBaziMonthIndex(7)).toBe(1); // 春分0°是中气不改月：卯月内仍卯1
    expect(getBaziMonthIndex(29)).toBe(2); // 已过清明15°节界 → 辰2
  });

  it("非法/超范围黄经归一化处理（负角/超360）", () => {
    expect(getBaziMonthIndex(-10)).toBe(getBaziMonthIndex(350));
    expect(getBaziMonthIndex(675)).toBe(getBaziMonthIndex(315));
  });
});

describe("B323 节气标注环（getSolarTermForLongitude）", () => {
  it("节点处：currentTerm 正确且 prevDifference=0", () => {
    const r = getSolarTermForLongitude(315);
    expect(r.currentTerm).toBe("立春");
    expect(r.prevTermDifference).toBe(0);
    expect(r.nextTermDifference).toBe(15);
    expect(r.nextTermName).toBe("雨水");
  });

  it("环回：0°=春分、359.9°当前=惊蛰且 next=春分", () => {
    expect(getSolarTermForLongitude(0).currentTerm).toBe("春分");
    const r = getSolarTermForLongitude(359.9);
    expect(r.currentTerm).toBe("惊蛰");
    expect(r.nextTermName).toBe("春分");
    expect(r.nextTermDifference).toBeCloseTo(0.1, 5);
  });

  it("环自洽：任意黄经 current 距离 prev+next 与 15° 步长一致（nextDiff+prevDiff≤30）", () => {
    for (const lon of [0, 7.5, 100, 200, 314.9, 359.9]) {
      const r = getSolarTermForLongitude(lon);
      expect(r.prevTermDifference + r.nextTermDifference).toBeLessThanOrEqual(30.0001);
      expect(r.prevTermDifference).toBeGreaterThanOrEqual(0);
      expect(r.nextTermDifference).toBeGreaterThanOrEqual(0);
    }
  });

  it("确定性：同参同果", () => {
    const a = JSON.stringify(getSolarTermForLongitude(123.4));
    const b = JSON.stringify(getSolarTermForLongitude(123.4));
    expect(a).toBe(b);
  });
});
