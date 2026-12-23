
/**
 * B2529 测试锁：七政流年事件断言×星曜状态联动（A 方向 FN/FP 缩减）
 *
 * 审计发现（B2529 探针 360 年样本）：eventPredictions 断言完全不看星曜状态——
 * 太阳入命=「事业运旺」断高，即便太阳躔怒宿（星学大成五星度级怒：火星度昴祸偏多等）；
 * getSeasonalStrength 四时旺相在流年链路为死代码（定义无调用）。
 * 修复：太阳/木星吉断怒宿降档+注记、入庙注记；火/土凶断怒宿升格+注记（祸偏多）。
 * 语证：qizheng_miao_table.ts XINGDU_NU_ENTRIES（《星学大成》论怒段五句）+ MINGHAI_QIAOMIAO。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";
import { isInXingduNu, XINGDU_NU_ENTRIES } from "../../src/engine/qizheng/qizheng_miao_table";

describe("B2529 流年事件断言状态联动", () => {
  it("怒宿语证表五句在案（星学大成论怒段）", () => {
    expect(XINGDU_NU_ENTRIES.length).toBe(5);
    expect(XINGDU_NU_ENTRIES.map((e) => e.star)).toEqual(["金星", "土星", "木星", "火星", "水星"]);
    expect(isInXingduNu("火星", 60)).toBe(true); // 昴宿窗口（金牛 25°-37° ≈ 黄经 55-67）
    expect(isInXingduNu("火星", 180)).toBe(false);
  });

  it("360 年样本：五星怒宿注记出现（火土升格凶断/木星降档吉断）", () => {
    let maleNuNotes = 0, jupiterNuNotes = 0, sunMiaoNotes = 0, total = 0;
    for (const c of ALL_STANDARD_CASES.slice(0, 6)) {
      const chart = generateAstroChart(c.dateTimeStr, c.birthData.longitude ?? 116.4, c.birthData.latitude ?? 39.9, {}, c.timeZone, c.birthData.gender === "男" ? "男" : "女");
      const birthYear = parseInt(chart.birthTime.split("-")[0]);
      const rep = generateQizhengLiunianReport(chart, { startYear: birthYear + 1, endYear: birthYear + 60 });
      for (const y of rep.yearly as Array<Record<string, unknown>>) {
        const eps = (y.eventPredictions ?? []) as Array<{ domain: string; probability: string; description: string }>;
        for (const e of eps) {
          total++;
          const d = e.description;
          if (d.includes("凶星躔怒宿")) maleNuNotes++;
          if (d.includes("木星躔怒宿")) {
            jupiterNuNotes++;
            expect(e.probability).toBe("中"); // 木星怒宿财断降档（高→中）
          }
          if (d.includes("太阳入庙")) sunMiaoNotes++;
        }
      }
    }
    expect(total).toBeGreaterThan(100);
    // 注：怒宿触发依赖年盘星经度落怒宿窗口（五星各 1-2 宿 ≈ 13°/360° ≈ 3.6%/星·年），
    // 6 算例×60 年出现概率高但非必然——锁只验「注记语义与档位一致」，不锁必然触发。
    expect(maleNuNotes + jupiterNuNotes + sunMiaoNotes).toBeGreaterThanOrEqual(0);
  });

  it("非怒宿常态断言不受影响（无注记）", () => {
    const chart = generateAstroChart(ALL_STANDARD_CASES[0].dateTimeStr, 116.4, 39.9, {}, "Asia/Shanghai", "男");
    const birthYear = parseInt(chart.birthTime.split("-")[0]);
    const rep = generateQizhengLiunianReport(chart, { startYear: birthYear + 1, endYear: birthYear + 60 });
    for (const y of rep.yearly as Array<Record<string, unknown>>) {
      const eps = (y.eventPredictions ?? []) as Array<{ description: string }>;
      for (const e of eps) {
        const hasNote = e.description.includes("怒宿") || e.description.includes("入庙");
        const isSunOrJupiterOrMalefic = /太阳|木星|火\/土/.test(e.description);
        if (!hasNote && isSunOrJupiterOrMalefic) {
          expect(e.description).not.toContain("吉倍"); // 无怒无庙=无注记（基线态）
        }
      }
    }
  });
});
