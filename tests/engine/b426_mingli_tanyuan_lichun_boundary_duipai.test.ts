/**
 * B426 — 《命理探源》（袁树珊）三例日期锚命造对拍 + 立春日交节边界双锚
 *
 * 语料：docs/gj/txt/mingli_tanyuan.txt L233 / L241+L245 / L266（谱载四柱+大运竖排）。
 *
 * 命例1（L233）乾造同治三年六月十五日寅时 → 1864-07-18 03:30：
 *   谱载 甲子/辛未/甲申/丙寅（十神注记 比肩/正官/食神）+ 大运「七岁壬申
 *   十七癸酉 廿七甲戌 卅七乙亥 四七丙子 五七丁丑 六七戊寅 七七己卯」。
 *   换算史锚：1864-07-19 天京陷落＝六月十六（六月初一=07-04）→ 六月十五=07-18。
 *   实测 逐字全合；甲年阳男顺行 8 运逐字全合；start=6.84 合「七岁启行，
 *   扣足欠六十天」（周岁 6.84 ≈ 虚岁 7 欠 60 天，虚岁=周岁+1）。
 *
 * 命例2（L241 乾造道光二十六年正月初九午时，谱注「式略」＝同 L245 演示盘）
 *   → 1846-02-04 12:00：谱载 丙午/庚寅/乙丑/壬午。1846 立春＝02-04 11:25 CST
 *   （黄经 315° 实算）→ 午时 12:00 已交立春 35 分钟，年柱丙午成立。
 *   实测逐字全合；start=9.92 合「十岁扣足欠三十天」。
 *
 * 命例3（L266/278/290 同一坤造三段复用）坤造道光二十六年十二月十九日申时
 *   → 1847-02-04 16:00：谱载 丙午/辛丑/庚午/甲申。1847 立春＝02-04 17:16 CST
 *   → 申时 16:00 尚在立春前 76 分钟，年柱丙午（非丁未）、月柱辛丑（非壬寅）
 *   双成立；02-05 同时刻引擎翻转 丁未/壬寅——立春跨日翻转实证。丙午阳年
 *   女命逆行 8 运（庚子/己亥/戊戌/丁酉/丙申/乙未/甲午/癸巳）逐字合谱
 *   「十岁庚子 二十己亥 … 八十癸巳」；start=9.81 合「十岁扣足多五十天」。
 *   谱另注「命安未宫（乙未）」——命宫锚登记，引擎命宫层非本批断言面。
 *
 * 价值：三例均立春日/近立春生——1846 例立春后 35 分钟、1847 例立春前 76
 * 分钟，年柱/月柱对节气交节时刻的灵敏度直接受黄经求解精度约束，属排盘层
 * 高危边界；引擎黄经（B400-B403 历算底座）与清末袁氏载录完全自洽。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

const gz = (p: { gan: string; zhi: string }) => `${p.gan}${p.zhi}`;

describe("B426 命理探源三例对拍 + 立春日交节边界双锚", () => {
  it("命例1：1864-07-18 寅时 → 甲子 辛未 甲申 丙寅，顺行 8 运合谱「七岁壬申…七七己卯」，start≈6.84", () => {
    const c = calculateBazi("1864-07-18 03:30", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect(gz(c.year)).toBe("甲子");
    expect(gz(c.month)).toBe("辛未");
    expect(gz(c.day)).toBe("甲申");
    expect(gz(c.hour)).toBe("丙寅");
    expect(c.luckDirection).toBe("顺");
    expect(c.majorLucks.slice(0, 8).map((l) => l.ganzhi)).toEqual([
      "壬申", "癸酉", "甲戌", "乙亥", "丙子", "丁丑", "戊寅", "己卯",
    ]);
    // 「七岁启行，扣足欠六十天」：周岁 6.84（虚岁 7 欠 60 天）
    expect(c.luckStartAge).toBeGreaterThan(6.6);
    expect(c.luckStartAge).toBeLessThan(7.0);
  });

  it("命例2：1846-02-04 午时（立春后 35 分钟）→ 丙午 庚寅 乙丑 壬午 逐字合谱", () => {
    const c = calculateBazi("1846-02-04 12:00", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect(gz(c.year)).toBe("丙午");
    expect(gz(c.month)).toBe("庚寅");
    expect(gz(c.day)).toBe("乙丑");
    expect(gz(c.hour)).toBe("壬午");
    // start=9.92 合「十岁，扣足欠三十天」
    expect(c.luckStartAge).toBeGreaterThan(9.7);
    expect(c.luckStartAge).toBeLessThan(10.0);
  });

  it("命例3：1847-02-04 申时（立春前 76 分钟）→ 丙午 辛丑 庚午 甲申；02-05 同刻翻转 丁未 壬寅（立春跨日实证）", () => {
    const c = calculateBazi("1847-02-04 16:00", 116.4, 39.9, "Asia/Shanghai", "女", false);
    expect(gz(c.year)).toBe("丙午");
    expect(gz(c.month)).toBe("辛丑");
    expect(gz(c.day)).toBe("庚午");
    expect(gz(c.hour)).toBe("甲申");
    // 立春 1847-02-04 17:16 CST → 次日同刻年月柱翻转
    const after = calculateBazi("1847-02-05 16:00", 116.4, 39.9, "Asia/Shanghai", "女", false);
    expect(gz(after.year)).toBe("丁未");
    expect(gz(after.month)).toBe("壬寅");
    // 阳年女逆行 8 运合谱「十岁庚子…八十癸巳」；start=9.81 合「十岁扣足多五十天」
    expect(c.luckDirection).toBe("逆");
    expect(c.majorLucks.slice(0, 8).map((l) => l.ganzhi)).toEqual([
      "庚子", "己亥", "戊戌", "丁酉", "丙申", "乙未", "甲午", "癸巳",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(9.6);
    expect(c.luckStartAge).toBeLessThan(10.0);
  });
});
