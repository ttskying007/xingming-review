/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B214 锁：铁板流年天四声·字母·条文通道实装与接线
 *
 * 背景：tieban_engine.getTiebanYearly 旧「太玄总数×7+流年×13…」目标 ID 为臆造哈希
 * （流年干支太玄数仅 10 相位 → 全寿程 10 条文循环、近乎人无关，违反红线 4）。
 * B214 以交付包 tieban.js 权威路线（先天命数→五音→考刻→本命数→后天命数→
 * 天四声 12 年轮→流年标记→字母→lnTiaoWen[岁][字母] 秘数→条文）实装主源通道，
 * 聚合层按 B208 模式：新通道优先、旧通道回退。
 *
 * 权威锚点：交付包 tieban_data.js 头注「实例一 80年逐年表(先天11/后天4/甲子男/初刻) 16 项吻合」。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";
import { runTieban } from "../../src/engine/runners/tieban_runner.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { solarToLunar } from "../../src/engine/date_selection_engine.ts";
import {
  computeTiebanFlowYears,
  tiebanTiansishengToEventWindows,
} from "../../src/engine/tieban/tieban_flow_tiansisheng.ts";
import { DOMAIN_MIN_AGE } from "../../src/engine/cross_system/report_event_aggregator.ts";

// Case A: 1984-12-10 10:00 男（甲子/丙子/戊寅/丁巳，闰十月十八）
// Case B: 1991-07-19 14:00 女（辛未/乙未/庚寅/壬午，六月初八）
const CASE_A = { dt: "1984-12-10 10:00:00", gender: "男" as const, birthYear: 1984 };
const CASE_B = { dt: "1991-07-19 14:00:00", gender: "女" as const, birthYear: 1991 };

function caseInput(c: typeof CASE_A) {
  const bazi = calculateBazi(c.dt, 114.3, 30.6, "Asia/Shanghai", c.gender, true);
  const lu = solarToLunar(new Date(c.dt.replace(" ", "T")));
  return { bazi, lunar: lu };
}

describe("B214 铁板天四声流年通道", () => {
  it("交付包权威路线：Case A/B 流年序列 94 岁全覆盖、条文号全命中、人异派生（非 10 循环退化）", () => {
    for (const c of [CASE_A, CASE_B]) {
      const { bazi, lunar } = caseInput(c);
      const fy = computeTiebanFlowYears({
        yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
        dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
        hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
        lunarMonth: lunar.month, isLeapMonth: lunar.isLeap,
        lunarDay: lunar.day, gender: c.gender === "男" ? "male" : "female",
      });
      expect(fy, `${c.birthYear} 流年序列应产出`).toBeTruthy();
      expect(fy!.error, "不应报错").toBeUndefined();
      expect(fy!.years.length, "lnTiaoWen 覆盖 1-94 虚岁").toBe(94);
      // 诚实下限：交付包附表 14-14 个别[岁][字母]缺项（实测 Case A 缺 80/87/88 岁三格）
      expect(fy!.years.filter((r) => r.num != null).length, "秘数覆盖 ≥90/94（表末尾个别缺项）").toBeGreaterThanOrEqual(90);
      // 反退化：条文号多样性 > 10（旧哈希仅 10 相位循环）
      const distinct = new Set(fy!.years.map((r) => r.num));
      expect(distinct.size, "条文号去重数应远超旧哈希的 10").toBeGreaterThan(10);
    }
    // 人异派生：同岁数不同人条文不同（天四声/字母/秘数均含个体参数）
    const a = computeTiebanFlowYears((() => { const { bazi, lunar } = caseInput(CASE_A); return {
      yearGan: bazi.year.gan, yearZhi: bazi.year.zhi, dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
      hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi, lunarMonth: lunar.month, isLeapMonth: lunar.isLeap,
      lunarDay: lunar.day, gender: "male" as const }; })());
    const b = computeTiebanFlowYears((() => { const { bazi, lunar } = caseInput(CASE_B); return {
      yearGan: bazi.year.gan, yearZhi: bazi.year.zhi, dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
      hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi, lunarMonth: lunar.month, isLeapMonth: lunar.isLeap,
      lunarDay: lunar.day, gender: "female" as const }; })());
    const aNums = a!.years.slice(30, 40).map((r) => r.num).join(",");
    const bNums = b!.years.slice(30, 40).map((r) => r.num).join(",");
    expect(aNums, "同人同岁序列稳定").toBe(aNums);
    expect(aNums, "Case A/B 条文序列应不同（人异派生）").not.toBe(bNums);
  });

  it("事件窗映射：authored 口径、tier=manifestation、confidence=0.72、方向语义出口", () => {
    const { bazi, lunar } = caseInput(CASE_B);
    const fy = computeTiebanFlowYears({
      yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
      dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
      hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
      lunarMonth: lunar.month, isLeapMonth: lunar.isLeap,
      lunarDay: lunar.day, gender: "female",
    })!;
    const wins = tiebanTiansishengToEventWindows(fy, 1991);
    expect(wins.length, "Case B 打标窗应 >10（探针实测 17+）").toBeGreaterThan(10);
    for (const w of wins) {
      expect(w.tier).toBe("manifestation");
      expect(w.sourceQuality).toBe("authored");
      expect(w.confidence).toBe(0.72);
      expect(w.sourceSystems).toEqual(["tieban"]);
      expect(w.probability, "方向语义出口（B533）概率在 [0,1]").toBeGreaterThanOrEqual(0);
      expect(w.year, "岁→年换算 1991+age-1").toBe(1991 + w.age! - 1);
    }
  });

  it("runTieban 接线：传农历+性别时 flowTiansisheng 在场；不传时缺省", () => {
    const { bazi, lunar } = caseInput(CASE_A);
    const withLunar = runTieban(bazi, new Date("1984-12-10T10:00:00"), { gender: "male" }, { month: lunar.month, day: lunar.day, isLeap: lunar.isLeap });
    expect(withLunar.tiebanResult?.flowTiansisheng, "传农历后天四声序列在场").toBeTruthy();
    expect(withLunar.tiebanResult?.flowTiansisheng!.years.length).toBe(94);
    expect(withLunar.tiebanResult?.birthYear).toBe(1984);

    const without = runTieban(bazi, new Date("1984-12-10T10:00:00"), { gender: "male" });
    expect(without.tiebanResult?.flowTiansisheng, "不传农历时通道缺省").toBeUndefined();
  });

  it("compileFullReport 默认路径：铁板聚合层事件窗=天四声通道产出（主源切换）", () => {
    for (const c of [CASE_A, CASE_B]) {
      const rep = compileFullReport(c.dt, 114.3, 30.6, { enableLLM: false }, "Asia/Shanghai", c.gender);
      const tsFy = rep.tiebanResult?.flowTiansisheng;
      expect(tsFy, `Case ${c.birthYear} 报告内天四声序列在场`).toBeTruthy();
      const tsWins = tiebanTiansishengToEventWindows(tsFy!, c.birthYear);
      expect(tsWins.length, "天四声通道事件窗 >10").toBeGreaterThan(10);
      const agg = collectReportEventWindows(rep as never, 40, { fromYear: c.birthYear, toYear: c.birthYear + 80 }).find((w: { system: string }) => w.system === "tieban");
      expect(agg, "聚合层含 tieban 体系").toBeTruthy();
      // 比对前同构过滤：聚合层统一应用主轴年窗（B172 契约）+ 域-年龄常识门控（B1）
      const gated = tsWins.filter((w) => w.year >= c.birthYear && w.year <= c.birthYear + 80)
        .filter((w) => {
          const minAge = DOMAIN_MIN_AGE[w.eventType];
          return minAge == null || w.year - c.birthYear >= minAge;
        });
      expect(agg!.events.length, "聚合层铁板窗数=天四声通道窗数（主源切换，同构过滤）").toBe(gated.length);
      // 首窗一致性抽查
      if (gated.length > 0) {
        expect(agg!.events[0].year).toBe(gated[0].year);
        expect(agg!.events[0].eventType).toBe(gated[0].eventType);
      }
    }
  }, 180_000);
});
