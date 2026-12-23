/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门值符值使转盘与择吉扫描测试（G7.3d）
 * 覆盖：值符/值使落宫提取、转盘字段一致性、择吉逐日逐时辰扫描、
 * 评分区间与吉凶判定、最佳时辰与吉时推荐。
 */

import { describe, it, expect } from "vitest";
import { generateQimenChart } from "../../src/engine/qimen/qimen_engine";
import { NINE_PALACES } from "../../src/engine/qimen/qimen_params";
import {
  extractZhiFuZhiShi,
  analyzeZeji,
} from "../../src/engine/qimen/qimen_zeji";

const BASE = { year: 2026, month: 8, day: 18 };

function chartAt(hour: number) {
  return generateQimenChart({ ...BASE, hour, type: "hour" });
}

describe("值符值使转盘提取", () => {
  it("值符落宫的神盘八神为值符", () => {
    for (let h = 0; h < 24; h += 2) {
      const chart = chartAt(h);
      const info = extractZhiFuZhiShi(chart);
      expect(chart.shenPan[info.zhiFuPalace].god).toBe("值符");
    }
  });

  it("值使落宫的人盘八门为值使门", () => {
    for (let h = 0; h < 24; h += 2) {
      const chart = chartAt(h);
      const info = extractZhiFuZhiShi(chart);
      expect(chart.renPan[info.zhiShiPalace].door).toBe(chart.zhiShi);
      expect(info.zhiShiDoor).toBe(chart.zhiShi);
    }
  });

  it("值符星名与宫名正确", () => {
    const chart = chartAt(10);
    const info = extractZhiFuZhiShi(chart);
    expect(info.zhiFuStar).toBe(chart.zhiFu);
    expect(info.zhiFuPalaceName).toBe(NINE_PALACES[info.zhiFuPalace]);
    expect(info.zhiShiPalaceName).toBe(NINE_PALACES[info.zhiShiPalace]);
  });

  it("同一时辰内值符唯一且落宫不重复", () => {
    const chart = chartAt(14);
    const zfCount = chart.shenPan.filter((c) => c.god === "值符").length;
    expect(zfCount).toBe(1);
    const info = extractZhiFuZhiShi(chart);
    expect(info.zhiFuPalace).toBeGreaterThanOrEqual(0);
    expect(info.zhiFuPalace).toBeLessThan(9);
  });
});

describe("择吉扫描 analyzeZeji", () => {
  it("按指定天数输出逐日汇总，每日 12 时辰", () => {
    const days = 5;
    const result = analyzeZeji(BASE, { days });
    expect(result).toHaveLength(days);
    for (const day of result) {
      expect(day.entries).toHaveLength(12);
      expect(day.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(day.dayGanZhi).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
    }
  });

  it("逐日日期连续递增", () => {
    const result = analyzeZeji(BASE, { days: 3 });
    const dates = result.map((d) => new Date(d.date));
    for (let i = 1; i < dates.length; i++) {
      expect(dates[i].getTime() - dates[i - 1].getTime()).toBe(86400000);
    }
  });

  it("评分区间 0-10 且吉凶判定与分数一致", () => {
    const result = analyzeZeji(BASE, { days: 3 });
    for (const day of result) {
      for (const e of day.entries) {
        expect(e.score).toBeGreaterThanOrEqual(0);
        expect(e.score).toBeLessThanOrEqual(10);
        if (e.score >= 7) expect(e.level).toBe("吉");
        else if (e.score >= 4) expect(e.level).toBe("平");
        else expect(e.level).toBe("凶");
        expect(e.reason.length).toBeGreaterThan(0);
      }
    }
  });

  it("best 为当日最高分且 bestHours 全为吉时", () => {
    const result = analyzeZeji(BASE, { days: 3 });
    for (const day of result) {
      const max = Math.max(...day.entries.map((e) => e.score));
      expect(day.best).not.toBeNull();
      expect(day.best!.score).toBe(max);
      for (const h of day.bestHours) {
        const entry = day.entries.find((e) => e.hourLabel === h);
        expect(entry).toBeDefined();
        expect(entry!.score).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it("每日至少有一个评分原因包含值符信息", () => {
    const result = analyzeZeji(BASE, { days: 2 });
    for (const day of result) {
      const first = day.entries[0];
      expect(first.reason.some((r) => r.includes("值符"))).toBe(true);
      expect(first.hourLabel).toMatch(/时$/);
    }
  });

  it("同一天不同时辰的值符星/值使门可不同（转盘转动）", () => {
    const result = analyzeZeji(BASE, { days: 1 });
    const entries = result[0].entries;
    const starSet = new Set(entries.map((e) => e.star));
    const doorSet = new Set(entries.map((e) => e.zhiShiDoor));
    // 值符星随转盘转动，一天 12 时辰至少出现 2 种值符星/值使门组合
    expect(starSet.size).toBeGreaterThanOrEqual(2);
    expect(doorSet.size).toBeGreaterThanOrEqual(2);
  });
});
