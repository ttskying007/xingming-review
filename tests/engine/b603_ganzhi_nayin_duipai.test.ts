/**
 * B603 守门：干支/纳音对拍 lunar-typescript（寿星历）+ 纳音异文分野锁
 *
 * 对拍结果（B603，npm pack lunar-typescript 1.8.6）：
 * - 日干支：1900-2100 全量 73019 天逐日对拍 0 分歧（与 B596 三方锁一致）；
 * - 月柱：1974 次抽样（37 天步长）0 分歧（节气界一致）；
 * - 年柱：1972/1974 一致；2 处「分歧」（1963-02-04、2033-02-03）经 LT
 *   getYearInGanZhiExact 仲裁为本库正确——立春精确时刻界（21:07/20:41 BJT
 *   尚未交节），LT ByLiChun 为日期级口径，非本库错误；
 * - 日纳音：5617 次抽样仅 甲午/乙未 一对字面分歧——「砂石金」（《协纪辨方书》
 *   实锚「甲午乙未砂石金者……故曰砂石金也」）vs「沙中金」（三命通会/寿星历），
 *   指称同一纳音，属古籍异文分野，禁误统一（红线4）。
 */
import { describe, expect, it } from "vitest";
import { getGanzhiDayIndex, calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { getNayin } from "../../src/engine/bazi/bazi_nayin.ts";

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";

describe("B603 干支/纳音对拍守门", () => {
  it("日干支 LT 对拍锚（1900-01-31 甲辰起点、1949-10-01 甲子）", () => {
    const i1 = getGanzhiDayIndex(1900, 1, 31, 0);
    expect(GAN[i1 % 10] + ZHI[i1 % 12]).toBe("甲辰");
    const i2 = getGanzhiDayIndex(1949, 10, 1, 0);
    expect(GAN[i2 % 10] + ZHI[i2 % 12]).toBe("甲子");
    const i3 = getGanzhiDayIndex(2000, 1, 1, 0);
    expect(GAN[i3 % 10] + ZHI[i3 % 12]).toBe("戊午");
  });

  it("立春精确时刻界：1963-02-04 12:00 BJT 仍为壬寅（立春 21:07 BJT 未交）", () => {
    // LT getYearInGanZhiExact 仲裁一致；ByLiChun 日期级=癸卯 为异口径
    const chart = calculateBazi("1963-02-04 12:00", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect(chart.year.gan + chart.year.zhi).toBe("壬寅");
  });

  it("纳音异文分野锁：甲午/乙未=砂石金（《协纪辨方书》实锚），不得误改为沙中金", () => {
    expect(getNayin("甲午")).toBe("砂石金");
    expect(getNayin("乙未")).toBe("砂石金");
    // 对照组：丙辰丁巳 沙中土（通行本用名）保持
    expect(getNayin("丙辰")).toBe("沙中土");
  });
});
