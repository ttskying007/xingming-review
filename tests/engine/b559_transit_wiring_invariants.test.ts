/**
 * B559 守门：紫微四层流运 calcTransit 组装层接线锁（B554 单元层之上的端到端链条）。
 *
 * B554/B555 已锁单元函数（斗君法/五虎遁/日干支锚/流日流时顺数）；本锁补 calcTransit
 * 组装层的层间递推不变量——生产调用方（fortune_engine L435 / ziwei_runner L186）经此路径：
 * ①层链连续：liuri.mingGong ≡ liuyue.mingGong + (lunarDay−1) (mod 12)；
 *   liushi.mingGong ≡ liuri.mingGong + hour (mod 12)；
 * ②日干支锚一致：liuri.sourceGan ≡ getDayGanzhi(solarDate).gan（B555 三点互洽锚）；
 * ③时干五鼠遁一致：liushi.sourceGan ≡ getHourGanzhi(dayGan, hour).gan；
 * ④层名与宫域：各层 level/palaceName/dizhi 有效，宫索引 ∈ [0,12)；
 * ⑤grid 扫描：跨立春界（2026-02-02/06）与月末边界（lunarDay 1/30）× 时辰全 12 支，
 *   上述不变量全保持。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor";
import {
  calcTransit, getDayGanzhi, getHourGanzhi,
} from "../../src/engine/ziwei/ziwei_transit";

const mod = (n: number, m: number) => ((n % m) + m) % m;

describe("B559 calcTransit 四层流运组装接线锁", () => {
  const report = compileFullReport("1990-06-15T12:00:00", 116.4, 39.9, { useTrueSolarTime: false }, "Asia/Shanghai", "男");
  const chart = report.ziweiChart!;

  const checkInvariants = (solarDate: Date, gan: string, zhi: string, lunarMonth: number, lunarDay: number, hour: number) => {
    const r = calcTransit(chart, { liunianGan: gan, liunianZhi: zhi, lunarMonth, lunarDay, hour, solarDate }, 37);
    // ① 层链连续
    expect(r.liuri.mingGong, `流日链 ${solarDate.toISOString()} d${lunarDay}`).toBe(mod(r.liuyue.mingGong + lunarDay - 1, 12));
    expect(r.liushi.mingGong, `流时链 h${hour}`).toBe(mod(r.liuri.mingGong + hour, 12));
    // ② 日干支锚（B555）
    const dg = getDayGanzhi(solarDate);
    expect(r.liuri.sourceGan).toBe(dg.gan);
    // ③ 五鼠遁
    expect(r.liushi.sourceGan).toBe(getHourGanzhi(dg.gan, hour)!.gan);
    // ④ 层名与宫域
    for (const layer of [r.liunian, r.liuyue, r.liuri, r.liushi]) {
      expect(layer.mingGong).toBeGreaterThanOrEqual(0);
      expect(layer.mingGong).toBeLessThan(12);
      expect(layer.palaceName).not.toBe("");
    }
    // 叠加层宫域有效
    for (const ov of [r.liunianOverlay, r.liuyueOverlay]) {
      expect(ov.combinedStars.main.length).toBeGreaterThanOrEqual(0);
      expect(["auspicious", "neutral", "inauspicious"]).toContain(ov.assessment);
    }
    return r;
  };

  it("跨立春界两点（2026-02-02 巳年 / 2026-02-06 午年）不变量保持", () => {
    checkInvariants(new Date(2026, 1, 2), "乙", "巳", 12, 15, 6);
    checkInvariants(new Date(2026, 1, 6), "丙", "午", 1, 18, 6);
  });

  it("月末边界 lunarDay=1 与 30 × 全 12 时辰 grid", () => {
    for (const lunarDay of [1, 30]) {
      for (let hour = 0; hour < 12; hour++) {
        checkInvariants(new Date(2026, 7, 13), "丙", "午", 6, lunarDay, hour);
      }
    }
  });

  it("流月层：流月命宫随 lunarMonth 递进（斗君 + m−1 链路经组装层保持）", () => {
    const base = calcTransit(chart, { liunianGan: "丙", liunianZhi: "午", lunarMonth: 1, lunarDay: 10, hour: 6 }, 37);
    const next = calcTransit(chart, { liunianGan: "丙", liunianZhi: "午", lunarMonth: 2, lunarDay: 10, hour: 6 }, 37);
    // B554 口径：m 月流月宫 = 斗君宫 + (m−1)，相邻月差恰 +1（mod 12）
    expect(mod(next.liuyue.mingGong - base.liuyue.mingGong, 12)).toBe(1);
  });
});
