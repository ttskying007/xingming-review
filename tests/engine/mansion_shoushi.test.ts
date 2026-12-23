/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B147 授时历「至元所测」28 宿距度落表黄金测试
 * 权威基准：《元史·天文志·周天列宿度》五朝测距对照表「至元所测」栏
 * （识典古籍/中华书局数字化《元史》LS0023_81 章，2026-09 抓取核对），
 * 郭守敬新制浑仪二线实测，百进制分（每度=100分）。
 * 自洽性证明（落表核定标准）：四象合计 东79.20/北93.80/西83.85/南108.40
 * 恰 = 365.25 度；各象内逐宿累加与正文合计行全部吻合。
 */

import { describe, it, expect } from "vitest";
import { MANSION_CONFIG, resolveMansionSystem } from "../../src/engine/mansion_config.ts";

const S = MANSION_CONFIG.SHOUSHI;
const byName = (n: string) => S.find((m) => m.name === n)!;

describe("SHOUSHI 授时历至元测距（B147）", () => {
  it("原文数值抽查（逐宿与《元史》至元栏一致）", () => {
    // 东：角十二度一十分 亢九度二十分 氐十六度三十分 房五度六十分 心六度五十分 尾十九度一十分 箕十度四十分
    expect(byName("角").spanArc).toBe(12.1);
    expect(byName("亢").spanArc).toBe(9.2);
    expect(byName("氐").spanArc).toBe(16.3);
    expect(byName("房").spanArc).toBe(5.6);
    expect(byName("心").spanArc).toBe(6.5);
    expect(byName("尾").spanArc).toBe(19.1);
    expect(byName("箕").spanArc).toBe(10.4);
    // 北：斗二十五度二十分 牛七度二十分 女十一度三十五分 虚八度九十五分 危十五度四十分 室十七度一十分 壁八度六十分
    expect(byName("斗").spanArc).toBe(25.2);
    expect(byName("牛").spanArc).toBe(7.2);
    expect(byName("女").spanArc).toBe(11.35);
    expect(byName("虚").spanArc).toBe(8.95);
    expect(byName("危").spanArc).toBe(15.4);
    expect(byName("室").spanArc).toBe(17.1);
    expect(byName("壁").spanArc).toBe(8.6);
    // 西：奎十六度六十分 娄十一度八十分 胃十五度六十分 昴十一度三十分 毕十七度四十分 觜五分 参十一度一十分
    expect(byName("奎").spanArc).toBe(16.6);
    expect(byName("娄").spanArc).toBe(11.8);
    expect(byName("胃").spanArc).toBe(15.6);
    expect(byName("昴").spanArc).toBe(11.3);
    expect(byName("毕").spanArc).toBe(17.4);
    expect(byName("觜").spanArc).toBe(0.05);
    expect(byName("参").spanArc).toBe(11.1);
    // 南：井三十三度三十分 鬼二度二十分 柳十三度三十分 星六度三十分 张十七度二十五分 翼十八度七十五分 轸十七度三十分
    expect(byName("井").spanArc).toBe(33.3);
    expect(byName("鬼").spanArc).toBe(2.2);
    expect(byName("柳").spanArc).toBe(13.3);
    expect(byName("星").spanArc).toBe(6.3);
    expect(byName("张").spanArc).toBe(17.25);
    expect(byName("翼").spanArc).toBe(18.75);
    expect(byName("轸").spanArc).toBe(17.3);
  });

  it("四象合计与正文标注一致：东79.20 北93.80 西83.85 南108.40，周天恰 365.25", () => {
    const E = S.slice(0, 7).reduce((a, m) => a + m.spanArc, 0);
    const N = S.slice(7, 14).reduce((a, m) => a + m.spanArc, 0);
    const W = S.slice(14, 21).reduce((a, m) => a + m.spanArc, 0);
    const So = S.slice(21, 28).reduce((a, m) => a + m.spanArc, 0);
    expect(+E.toFixed(2)).toBe(79.2);
    expect(+N.toFixed(2)).toBe(93.8);
    expect(+W.toFixed(2)).toBe(83.85);
    expect(+So.toFixed(2)).toBe(108.4);
    expect(+(E + N + W + So).toFixed(2)).toBe(365.25);
  });

  it("宿界连续：startArc 逐宿累加无重叠无缝隙；resolveMansionSystem 可取", () => {
    let acc = 0;
    for (const m of S) {
      expect(m.startArc).toBeCloseTo(acc, 6);
      acc += m.spanArc;
    }
    expect(+acc.toFixed(2)).toBe(365.25);
    expect(resolveMansionSystem("SHOUSHI")).toHaveLength(28);
  });
});
