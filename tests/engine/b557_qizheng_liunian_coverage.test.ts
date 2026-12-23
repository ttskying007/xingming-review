/**
 * B557 守门：七政流年报告年份轴覆盖连续性 + 行限小数宫界缺口修复锁（B554/B552 同构——七政流运面）。
 *
 * B557 修复（P2 口径级）：XMSY_LIMIT_V1 行限时间轴 LIMIT_SPANS 含小数（奴仆/男女/田宅 4.5），
 * 旧「endAge = start + span − 1（含尾）+ 下段 start = endAge + 1」在小数尾处产生 1 岁缺口
 * （如 [84,87.5] 与 [88.5,92] 之间的 88 岁），流年查找落空 → limitPalace=「未知」且静默跳过
 * 限层评分。修复：annualLimitDetails 循环与四处查找改半开区间 [start, start+span)
 * （整数 span 行为不变；annual_evidence_engine / detailed_reading_engine 同口径加固）。
 *
 * 不变量（20 算例）：
 * ①yearly 覆盖 startYear..endYear 无缝（流年星盘失败不得静默跳年）；
 * ②每岁 ganZhi = ganzhiOfYear(year)、taiSuiBranch = 年支、age = year − birthYear + 1、score 有限；
 * ③自首限起限岁起 limitPalace ≠ 未知（缺口回归锁：起限后无落空岁）；首限前年份允许「未知」（限未起）；
 * ④dayunSteps 实数线首尾相接（next.start == prev.end + 1）。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("B557 七政流年年份轴覆盖连续性全算例扫", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：流年覆盖与行限无缺口`, () => {
      const chart = generateAstroChart(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        {},
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const birthYear = parseInt(chart.birthTime.split("-")[0]);
      const startYear = birthYear + 1;
      const endYear = birthYear + 106;
      const rep = generateQizhengLiunianReport(chart, { startYear, endYear });

      // ① 覆盖无缝
      expect(rep.yearly.length, `${c.id} 年份轴无缝`).toBe(endYear - startYear + 1);
      expect(rep.yearly[0].year).toBe(startYear);
      expect(rep.yearly[rep.yearly.length - 1].year).toBe(endYear);

      const firstLimitStart = rep.dayunSteps[0]?.startAge ?? 1;
      const lastLimitEnd = rep.dayunSteps[rep.dayunSteps.length - 1]?.endAge ?? 91;
      for (const y of rep.yearly) {
        // ② 字段一致性
        expect(y.age, `${c.id} ${y.year} age`).toBe(y.year - birthYear + 1);
        const zi = ((y.year - 4) % 12 + 12) % 12;
        expect(y.taiSuiBranch, `${c.id} ${y.year} 太岁支`).toBe(DIZHI[zi]);
        expect(y.ganZhi, `${c.id} ${y.year} 干支`).toContain(DIZHI[zi]);
        expect(Number.isFinite(y.score), `${c.id} ${y.year} score 有限`).toBe(true);
        // ③ 起限后、限尽前无「未知」行限（缺口回归锁）；首限前/限尽后允许（限未起/限已尽）
        if (y.age >= firstLimitStart && y.age < lastLimitEnd + 1) {
          expect(y.limitPalace, `${c.id} ${y.year}（${y.age}岁）行限落空`).not.toBe("未知");
        }
      }

      // ④ 大限段实数线首尾相接
      for (let i = 1; i < rep.dayunSteps.length; i++) {
        expect(rep.dayunSteps[i].startAge, `${c.id} 限段${i} 衔接`)
          .toBeCloseTo(rep.dayunSteps[i - 1].endAge + 1, 6);
      }
    }, 300_000);
  }
});
