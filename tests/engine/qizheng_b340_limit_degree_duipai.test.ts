/**
 * B340 七政四余大限行度对拍测试（测试补强批，无引擎修改）
 *
 * 语料直锚：《张果星宗·定行限度法》（docs/gj/txt/zhangguo_xingzong.txt）：
 * - 「相貌限管十年、一年行三度、四个月行一度。宫禄限管十五年，一年行二度、
 *    六个月行一度。福德妻妾每限管十一年……四个月十二日行一度。迁移限管八年、
 *    一年行三度……疾厄限管七年……二个月二十四日行一度。奴仆男女田宅每限管
 *    四年、半……一个月二十四日行一度，兄弟财帛，每限管五年、一年行六度、
 *    两个月行一度。」
 *
 * 速度自洽验证（原文「行一度」间隔换算）：
 * - 相貌 4个月/度 → 12/4=3°/年 = 30/10 ✓；官禄 6个月/度 → 2°/年 = 30/15 ✓
 * - 福德 4月12日(4.4月)/度 → 12/4.4≈2.727°/年 = 30/11 ✓
 * - 迁移 3月零6日(3.2月)/度 → 12/3.2=3.75°/年 = 30/8 ✓
 * - 疾厄 2月24日(2.8月)/度 → 12/2.8≈4.286°/年 = 30/7 ✓
 * - 奴仆男女田宅 1月24日(1.8月)/度 → 12/1.8≈6.667°/年 = 30/4.5 ✓
 * - 兄弟财帛 2个月/度 → 6°/年 = 30/5 ✓
 * 引擎实现：calculateBaziLimitTimeline yearLong = startLong - elapsed*(30/span)
 * （processor_limit.ts），方向为黄经递减（逆行）。
 *
 * 洞微度限（DONGWEI_DEGREE，calculateDongweiLimitTimeline）：一岁一度逆行
 * （yearLong = ascLong - (age-1)）。该口径已在 UI 诚实标注为「一岁一度行限
 * (洞微度限)」（LifespanOrbitPanel/VersionConfigPanel），与百六宫分非匀速限
 * （DONGWEI_PALACE）并列。语料《逐年行限度法》原文缺图（「逐年行限度法：缺图」），
 * 逆行方向与一岁一度均为工程口径（developer_note 登记，B340）。
 *
 * 注：原文福德条「一年行二度、七十二分七秒」与疾厄条「四度二十八分五十秒」
 * 分秒数与其自列「行一度」间隔不自洽（疑刻本讹误），按 B65 版本歧义原则登记
 * 不擅改语料，行度速度以原文「行一度」间隔（即 30/限年）为准。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { generateAstroChart } from "../../src/engine/processor_natal";
import {
  calculateBaziLimitTimeline,
  calculateDongweiLimitTimeline,
} from "../../src/engine/processor_limit";

const CORPUS = readFileSync(
  new URL("../../docs/gj/txt/zhangguo_xingzong.txt", import.meta.url),
  "utf8"
);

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

/** 逆行年步长：((long0 - long1 + 360) % 360)；longitudes 已 toFixed(2) 量化，处理 0/360 环绕 */
function retroDelta(long0: number, long1: number): number {
  return Number((((long0 - long1) % 360) + 360) % 360);
}

/** 量化容差：经度 toFixed(2)，两值相减误差上限 0.01 */
const Q = 0.011;

describe("B340 语料直锚：《张果星宗·定行限度法》行度原文", () => {
  it("相貌限管十年、一年行三度、四个月行一度（完整引用）", () => {
    expect(CORPUS).toContain("相貌限管十年、一年行三度、四个月行一度");
  });
  it("宫禄限管十五年，一年行二度、六个月行一度（完整引用）", () => {
    expect(CORPUS).toContain("宫禄限管十五年，一年行二度、六个月行一度");
  });
  it("福德妻妾十一年四个月十二日行一度（完整引用）", () => {
    expect(CORPUS).toContain(
      "福德妻妾每限管十一年，一年行二度、七十二分七秒、四个月十二日行一度"
    );
  });
  it("迁移八年/疾厄七年行度间隔（完整引用）", () => {
    expect(CORPUS).toContain(
      "迁移限管八年、一年行三度、七十五分三个月零六日行一度"
    );
    expect(CORPUS).toContain(
      "疾厄限管七年、一年行四度，二十八分五十秒、二个月二十四日行一度"
    );
  });
  it("奴仆男女田宅四年半/兄弟财帛五年行度间隔（完整引用）", () => {
    expect(CORPUS).toContain(
      "奴仆男女田宅每限管四年、半，一年行六度，六十分六秒，一个月二十四日行一度"
    );
    expect(CORPUS).toContain(
      "兄弟财帛，每限管五年、一年行六度、两个月行一度"
    );
  });
  it("逐年行限度法缺图登记（度限方向无原文依据的诚实化前提）", () => {
    expect(CORPUS).toContain("逐年行限度法：缺图");
  });
});

describe("B340 物理限行年法：行度速度 = 30/限年（定行限度法）", () => {
  const chart = buildChart();
  const timeline = calculateBaziLimitTimeline(chart);

  function rateOf(palace: string): number {
    const seg = timeline.find((s) => s.palaceName === palace);
    expect(seg, `应存在${palace}限段`).toBeTruthy();
    const d = seg!.annualLimitDetails!;
    expect(d.length, `${palace}限年度明细`).toBeGreaterThan(1);
    return retroDelta(d[0].longitude, d[1].longitude);
  }

  it("命宫/官禄 2°/年（30/15，原文一年行二度）", () => {
    expect(Math.abs(rateOf("命宫") - 2)).toBeLessThan(Q);
    expect(Math.abs(rateOf("官禄") - 2)).toBeLessThan(Q);
  });

  it("相貌 3°/年（30/10，原文一年行三度）", () => {
    expect(Math.abs(rateOf("相貌") - 3)).toBeLessThan(Q);
  });

  it("福德/夫妻 30/11 °/年（原文四个月十二日行一度）", () => {
    expect(Math.abs(rateOf("福德") - 30 / 11)).toBeLessThan(Q);
    expect(Math.abs(rateOf("夫妻") - 30 / 11)).toBeLessThan(Q);
  });

  it("迁移 3.75°/年（30/8，原文三个月零六日行一度）", () => {
    expect(Math.abs(rateOf("迁移") - 3.75)).toBeLessThan(Q);
  });

  it("疾厄 30/7 °/年（原文二个月二十四日行一度）", () => {
    expect(Math.abs(rateOf("疾厄") - 30 / 7)).toBeLessThan(Q);
  });

  it("奴仆/男女/田宅 30/4.5 °/年（原文一个月二十四日行一度）", () => {
    for (const p of ["奴仆", "男女", "田宅"]) {
      expect(Math.abs(rateOf(p) - 30 / 4.5)).toBeLessThan(Q);
    }
  });

  it("兄弟/财帛 6°/年（30/5，原文两个月行一度）", () => {
    expect(Math.abs(rateOf("兄弟") - 6)).toBeLessThan(Q);
    expect(Math.abs(rateOf("财帛") - 6)).toBeLessThan(Q);
  });

  it("行度方向为黄经递减（逆行，developer_note 登记）", () => {
    for (const seg of timeline) {
      const d = seg.annualLimitDetails!;
      if (d.length < 2) continue;
      const delta = retroDelta(d[0].longitude, d[1].longitude);
      expect(delta, `${seg.palaceName}限年度递减步长`).toBeGreaterThan(0);
      expect(delta).toBeLessThan(30);
    }
  });

  it("相貌 10 年 × 3°/年 = 30°（一宫），首末年度经度差闭合", () => {
    const xm = timeline.find((s) => s.palaceName === "相貌")!;
    const d = xm.annualLimitDetails!;
    const total = retroDelta(d[0].longitude, d[d.length - 1].longitude);
    expect(Math.abs(total - 3 * (d.length - 1))).toBeLessThan(Q);
    expect(d.length).toBe(10);
  });
});

describe("B340 洞微度限：一岁一度逆行（UI 诚实标注口径）", () => {
  const chart = buildChart();
  const timeline = calculateDongweiLimitTimeline(chart);
  const ascLong = chart.ascendantLongitude;

  it("一岁一度：age N 年度经度 = (ascLong - (N-1)) mod 360", () => {
    const first = timeline[0].annualLimitDetails!;
    for (const age of [1, 2, 3]) {
      const expected = Number((((ascLong - (age - 1)) % 360) + 360) % 360);
      expect(first[age - 1].longitude).toBeCloseTo(expected, 2);
      expect(first[age - 1].age).toBe(age);
    }
  });

  it("全 91 年逐龄闭合：经度恒等于 ascLong-(age-1)，无缺龄无重复", () => {
    const all = timeline.flatMap((s) => s.annualLimitDetails!);
    const ages = all.map((x) => x.age).sort((a, b) => a - b);
    expect(ages.length).toBe(91);
    expect(ages[0]).toBe(1);
    expect(ages[90]).toBe(91);
    for (let i = 0; i < ages.length; i++) expect(ages[i]).toBe(i + 1);
    for (const row of all) {
      const expected = Number(((((ascLong - (row.age - 1)) % 360) + 360) % 360).toFixed(2));
      expect(row.longitude).toBeCloseTo(expected, 2);
    }
  });

  it("起始年度经度 = 命度（ascLong）", () => {
    const first = timeline[0].annualLimitDetails!;
    expect(first[0].longitude).toBeCloseTo(ascLong, 2);
  });

  it("行度方向为黄经递减（逆行，developer_note 登记）", () => {
    const first = timeline[0].annualLimitDetails!;
    expect(retroDelta(first[0].longitude, first[1].longitude)).toBeCloseTo(1, 2);
    expect(retroDelta(first[1].longitude, first[2].longitude)).toBeCloseTo(1, 2);
  });
});
