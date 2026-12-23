/**
 * B551 守门：紫微全 20 算例大限宫序顺逆扫（B548 结构面延伸——大限方向维度）。
 *
 * 不变量（《全书》大限排法，ziwei_engine L648-662 同源）：
 * ①十二限齐、首限起运岁=局数（B548 已锁，此处复锁首限宫=命宫）；
 * ②阳男阴女顺行（宫位地支序 +1/限）、阴男阳女逆行（-1/限）；
 * ③宫序首尾衔接无跳位。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { compileFullReport } from "../../src/engine/processor";

const YANG_GANS = new Set(["甲", "丙", "戊", "庚", "壬"]);

describe("B551 紫微大限宫序顺逆全算例扫", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：大限宫序结构完整`, () => {
      const report = compileFullReport(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        { useTrueSolarTime: false },
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const chart = report.ziweiChart!;
      expect(chart.daxian, `${c.id} 十二限齐`).toHaveLength(12);

      // 首限宫=命宫
      expect(chart.daxian[0].palace, `${c.id} 首限宫=命宫`).toBe(chart.mingGong);

      // 方向：阳男阴女顺行（+1/限），阴男阳女逆行（-1/限）
      const gan = chart.yearGanzhi?.[0];
      expect(gan, `${c.id} 年干可用`).toBeTruthy();
      const isForward =
        (YANG_GANS.has(gan!) && c.birthData.gender === "male") ||
        (!YANG_GANS.has(gan!) && c.birthData.gender === "female");
      const dir = isForward ? 1 : -1;

      chart.daxian.forEach((d, i) => {
        const expectPalace = (((chart.mingGong + dir * i) % 12) + 12) % 12;
        expect(d.palace, `${c.id} 限${i} 宫序（${isForward ? "顺" : "逆"}行）`).toBe(expectPalace);
      });
    }, 300_000);
  }
});
