/**
 * 七政四余洞微大限十二宫分限年限测试（目标三收口）
 *
 * 古籍依据：《张果星宗·定行限度法》（本地 docs/古籍原文/张果星宗_殆知阁.txt）：
 * - 相貌限管十年（一年行三度，四个月行一度）
 * - 宫禄限管十五年（一年行二度，六个月行一度）
 * - 福德、妻妾各管十一年
 * - 迁移限管八年
 * - 疾厄限管七年
 * - 奴仆、男女、田宅各管四年半
 * - 兄弟、财帛各管五年（一年行六度，两个月行一度）
 *
 * 背景：2026-09 审计发现财帛限原实现为 10 年，与古籍明文「五年」不符，
 * 已修正 LIMIT_SPANS（processor_limit.ts）。命宫（童限）古本正文缺页，
 * 现行 15 年为 developer_note 工程口径。
 */
import { describe, it, expect } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";

function buildChart() {
  return generateAstroChart(
    "1990-05-15 10:30:00",
    116.4,
    39.9,
    {},
    "Asia/Shanghai",
    "男",
    "未婚"
  );
}

describe("洞微大限十二宫分限年限（《张果星宗·定行限度法》）", () => {
  const chart = buildChart();
  const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 1990 });
  const steps = report.dayunSteps;

  function spanOf(palace: string): number {
    const s = steps.find((x) => x.palace === palace);
    expect(s, `应存在${palace}限步骤`).toBeTruthy();
    return s!.endAge - s!.startAge + 1;
  }

  it("十二宫限序完整（命宫起始）", () => {
    expect(steps.length).toBe(12);
    const names = steps.map((s) => s.palace);
    expect(names).toEqual([
      "命宫", "相貌", "福德", "官禄", "迁移", "疾厄",
      "夫妻", "奴仆", "男女", "田宅", "兄弟", "财帛",
    ]);
  });

  it("相貌 10 年 / 官禄 15 年 / 福德 11 年 / 迁移 8 年 / 疾厄 7 年", () => {
    expect(spanOf("相貌")).toBe(10);
    expect(spanOf("官禄")).toBe(15);
    expect(spanOf("福德")).toBe(11);
    expect(spanOf("迁移")).toBe(8);
    expect(spanOf("疾厄")).toBe(7);
  });

  it("夫妻 11 年 / 奴仆男女田宅各 4.5 年（半数）", () => {
    expect(spanOf("夫妻")).toBe(11);
    expect(spanOf("奴仆")).toBe(4.5);
    expect(spanOf("男女")).toBe(4.5);
    expect(spanOf("田宅")).toBe(4.5);
  });

  it("兄弟财帛各管五年（财帛 10→5 修正锚点）", () => {
    expect(spanOf("兄弟")).toBe(5);
    expect(spanOf("财帛")).toBe(5);
  });

  it("财帛限为末限（102.5-106.5 岁），全寿程约 107 岁", () => {
    const caibo = steps.find((s) => s.palace === "财帛")!;
    expect(caibo.startAge).toBeCloseTo(102.5, 6);
    expect(caibo.endAge).toBeCloseTo(106.5, 6);
    const last = steps[steps.length - 1];
    expect(last.palace).toBe("财帛");
  });
});
