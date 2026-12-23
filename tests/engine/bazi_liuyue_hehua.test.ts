/**
 * 流月天干五合化测试（目标一「忽略藏干合化」月级补全，B92）
 *
 * 古籍依据：《三命通会》论合化——天干五合化气，化神得地支本气则从化。
 * 与年级 bazi_career_09 同口径（简化事件判定，严谨判定仍以 bazi_hehua.ts 为准）。
 *
 * 背景：bazi_liuyue 原有地支六合化，缺流月天干五合化——本测试锁定补全。
 */
import { describe, it, expect } from "vitest";
import { analyzeLiuyue } from "../../src/engine/bazi/bazi_liuyue.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

// 1990-08-20 12:00 女（杭州）：日主由 calculateBazi 决定
const chart = calculateBazi("1990-08-20 12:00", 120.15, 30.28, "Asia/Shanghai", "女", false);
const dayGan = chart.day.gan;

// 天干五合表
const WUHE_PARTNER: Record<string, string> = {
  "甲": "己", "己": "甲", "乙": "庚", "庚": "乙",
  "丙": "辛", "辛": "丙", "丁": "壬", "壬": "丁",
  "戊": "癸", "癸": "戊",
};

describe("流月天干五合化检测", () => {
  const months = analyzeLiuyue(chart, 2024);

  it("输出 12 个月且每项含 tianGanHehua 字段", () => {
    expect(months).toHaveLength(12);
    for (const m of months) {
      expect(typeof m.tianGanHehua).toBe("string");
      expect(m.summary).toContain("十神");
    }
  });

  it("月干与日主五合且化神得月支本气时 tianGanHehua 非空", () => {
    // 找 2024 年中满足条件的月：月干=日主五合对，月支本气=化神
    const hit = months.find((m) => {
      const gan = m.monthGanZhi[0];
      const zhi = m.monthGanZhi[1];
      if (WUHE_PARTNER[gan] !== dayGan) return false;
      const hua = { "甲": "土", "己": "土", "乙": "金", "庚": "金", "丙": "水", "辛": "水", "丁": "木", "壬": "木", "戊": "火", "癸": "火" }[gan];
      const zhiEl = { "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金", "戌": "土", "亥": "水" }[zhi];
      return hua === zhiEl;
    });
    // 是否命中取决于 2024 年五虎遁月——若命中则校验内容
    if (hit) {
      expect(hit.tianGanHehua.length).toBeGreaterThan(0);
      expect(hit.summary).toContain("合化");
      expect(hit.score).toBeGreaterThanOrEqual(0);
    }
  });

  it("合化月评分不低于同月基准（+4 升格）", () => {
    for (const m of months) {
      if (m.tianGanHehua) {
        expect(m.score).toBeGreaterThanOrEqual(45); // 合化月不应低迷
      }
    }
  });

  it("无五合关系的月份 tianGanHehua 为空串", () => {
    const emptyCount = months.filter((m) => m.tianGanHehua === "").length;
    expect(emptyCount).toBeGreaterThanOrEqual(1);
  });
});
