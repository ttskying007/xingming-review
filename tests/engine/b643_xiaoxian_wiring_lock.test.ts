/**
 * B643 守门：行年小限接线锁——buildQizhengLiunianYear 输出 xiaoxianBranch，
 * 等于 calculateXingnianXiaoxian(命宫支, age)（命宫起逆行一年一宫，B642 诀）。
 */
import { describe, expect, it } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport, calculateXingnianXiaoxian } from "../../src/engine/qizheng/qizheng_liunian_engine";

describe("B643 行年小限接线：流年输出 xiaoxianBranch = 命宫逆行 age-1", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：首中尾三岁小限宫全等`, () => {
      const chart = generateAstroChart(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        {},
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const mingBranch = chart.palaces?.["命宫"]?.branchPalace ?? "";
      expect(mingBranch).toBeTruthy();
      const birthYear = parseInt(chart.birthTime.split("-")[0]);
      const rep = generateQizhengLiunianReport(chart, { startYear: birthYear + 1, endYear: birthYear + 106 });
      for (const i of [0, Math.floor(rep.yearly.length / 2), rep.yearly.length - 1]) {
        const y = rep.yearly[i];
        expect(y.xiaoxianBranch, `${c.id} ${y.year}岁${y.age} 小限宫`).toBe(
          calculateXingnianXiaoxian(mingBranch, y.age)
        );
      }
      // age 口径（repo：year−birthYear+1）下小限仍与逆行公式全等（上断言已覆盖）
    });
  }
});
