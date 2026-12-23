/**
 * B552 守门：七政洞微大限全 20 算例连续性/分限年数扫（B550/B551 结构面同构——七政限运面）。
 *
 * 不变量（processor_limit.calculateDongweiLimitTimeline 几何推导同源）：
 * ①限段覆盖 1..91 岁连续无缝（首段起 1、逐段 startAge=prev.endAge+1、末段止 91）；
 * ②首段 palaceName === "命宫"（命度起限，探针 6/6 实证）；
 * ③行限 -1°/年：命宫部分年限 d0∈(0,30]，其后每宫恰 30 年（30°÷1°每年；末段若被
 *   91 岁截断则为部分年）——同宫多宿分段聚合后仍成立。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { calculateDongweiLimitTimeline } from "../../src/engine/processor_limit";

describe("B552 洞微大限连续性与分限年数全算例扫", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：洞微大限结构完整`, () => {
      const chart = generateAstroChart(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        {},
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const tl = calculateDongweiLimitTimeline(chart);
      expect(tl.length, `${c.id} 限段非空`).toBeGreaterThan(0);

      // ① 连续无缝覆盖 1..91
      expect(tl[0].startAge, `${c.id} 首段起 1 岁`).toBe(1);
      tl.forEach((seg, i) => {
        expect(seg.endAge, `${c.id} 段${i} endAge≥startAge`).toBeGreaterThanOrEqual(seg.startAge);
        if (i > 0) {
          expect(seg.startAge, `${c.id} 段${i} 与前段无缝衔接`).toBe(tl[i - 1].endAge + 1);
        }
      });
      expect(tl[tl.length - 1].endAge, `${c.id} 末段止 91 岁`).toBe(91);

      // ② 首段命宫
      expect(tl[0].palaceName, `${c.id} 首段=命宫（命度起限）`).toBe("命宫");

      // ③ 分限年数：聚合同宫分段后，命宫部分年、后续各宫 30 年（末段可截断）
      const palSeq: { name: string; years: number }[] = [];
      for (const seg of tl) {
        const yrs = seg.endAge - seg.startAge + 1;
        const last = palSeq[palSeq.length - 1];
        if (last && last.name === seg.palaceName) last.years += yrs;
        else palSeq.push({ name: seg.palaceName, years: yrs });
      }
      expect(palSeq[0].years, `${c.id} 命宫部分年∈(0,30]`).toBeLessThanOrEqual(30);
      expect(palSeq[0].years, `${c.id} 命宫至少 1 年`).toBeGreaterThanOrEqual(1);
      for (let k = 1; k < palSeq.length; k++) {
        const isLast = k === palSeq.length - 1;
        if (isLast && palSeq[k].years < 30) continue; // 91 岁截断
        expect(palSeq[k].years, `${c.id} 宫${k}(${palSeq[k].name}) 行 30 年（-1°/年×30°）`).toBe(30);
        expect(palSeq[k].name, `${c.id} 宫${k} 宫名不重复出现`).not.toBe("命宫");
      }
    });
  }
});
