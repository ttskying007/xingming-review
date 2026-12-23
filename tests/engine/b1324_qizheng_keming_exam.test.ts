/**
 * B1324 七政科名星考试判据锁（案例 A 2002/exam 七政盲点收口）
 *
 * 语证：《星学大成·定科名星》（xingxue_dacheng.txt @7770）：
 *   「科名十干配天元　庙旺之时第一仙　若居陷没及留逆　发荐连连不步蟾」
 *   原注：科名星若在七强顺段旺庙则名位高也；若在五弱及留逆段虽中科甲名次低也。
 *
 * 判据：生年干五行所配五星 = 科名星；流月多数采样日处入庙/乘旺宫且顺行
 * → EXAM_CERTIFICATION 月窗（操作化细节见 qizheng_keming_exam.ts 模块头）。
 *
 * B1243 体例：真值年 2002（案例 A 职高毕业）为 TP 检验例；案例 A 七政 EXAM
 * 其余触发年（12 年周期外行星驻庙旺宫所致）为年面通道信号，无真值年份冲突，
 * 登记为诚实化 FP 候选（域级 presence-only 矩阵不受影响）。
 */
import { describe, expect, it } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal.ts";
import { branchPalaceOfLongitude } from "../../src/engine/processor_natal.ts";
import {
  KEMING_STAR_BY_GAN,
  kemingMonthVerdict,
  type KemingDaySample,
} from "../../src/engine/qizheng/qizheng_keming_exam.ts";
import {
  getQizhengMonthlyEventWindowsRange,
  rollupQizhengYearlyWindows,
} from "../../src/engine/qizheng/qizheng_monthly_transit.ts";
import type { SystemVersionConfig } from "../../src/engine/types.ts";

const CFG: SystemVersionConfig = {
  useTrueSolarTime: false,
  sourceEdition: "tongji",
  siyuAlgorithm: "analysis",
  mansionSystem: "classical",
  dayNightPrecision: "civil",
} as unknown as SystemVersionConfig;

/** 案例 A：1984-12-10 10:00 男（甲子 丙子 戊寅 丁巳），生年干甲 → 科名星=木星 */
function buildCaseAChart() {
  return generateAstroChart("1984-12-10 10:00:00", 114.3, 30.6, CFG, "Asia/Shanghai", "男");
}

describe("B1324 科名星十干配天元（星学大成·定科名星）", () => {
  it("十干配属歌诀映射（甲乙木/丙丁火/戊己土/庚辛金/壬癸水）", () => {
    expect(KEMING_STAR_BY_GAN["甲"]).toBe("木星");
    expect(KEMING_STAR_BY_GAN["乙"]).toBe("木星");
    expect(KEMING_STAR_BY_GAN["丙"]).toBe("火星");
    expect(KEMING_STAR_BY_GAN["己"]).toBe("土星");
    expect(KEMING_STAR_BY_GAN["庚"]).toBe("金星");
    expect(KEMING_STAR_BY_GAN["辛"]).toBe("金星");
    expect(KEMING_STAR_BY_GAN["癸"]).toBe("水星");
    expect(Object.keys(KEMING_STAR_BY_GAN)).toHaveLength(10);
  });

  it("黄经→支宫单源（branchPalaceOfLongitude 与 locatePalaceAndMansion 同源）", () => {
    expect(branchPalaceOfLongitude(0)).toBe("戌"); // 0-30° 戌宫
    expect(branchPalaceOfLongitude(95)).toBe("未"); // 90-120° 未宫（巨蟹）
    expect(branchPalaceOfLongitude(335)).toBe("亥"); // 330-360° 亥宫（双鱼）
  });
});

describe("B1324 科名星月判（庙旺+顺行）", () => {
  it("木星未宫（乘旺）顺行多数日→触发；留逆段→不触发", () => {
    // 木星乘旺：未/亥；留逆段原注「虽中科甲名次低也」为降等条件非触发条件
    const direct: KemingDaySample[] = Array.from({ length: 30 }, () => ({ lon: 95, retro: false }));
    expect(kemingMonthVerdict("木星", direct).fire).toBe(true);
    const retroAll: KemingDaySample[] = Array.from({ length: 30 }, () => ({ lon: 95, retro: true }));
    const vRetro = kemingMonthVerdict("木星", retroAll);
    expect(vRetro.fire).toBe(false);
    expect(vRetro.goodDays).toBe(0);
    // 陷宫（如戌宫太阳庙位非木星庙旺）顺行也不触发
    const wrongPalace: KemingDaySample[] = Array.from({ length: 30 }, () => ({ lon: 5, retro: false }));
    expect(kemingMonthVerdict("木星", wrongPalace).fire).toBe(false);
  });
});

describe("B1324 案例 A 七政 EXAM 真值年命中", () => {
  it("2002（职高毕业）产出 EXAM_CERTIFICATION 年窗（qizheng 通道）", () => {
    const chart = buildCaseAChart();
    const monthly = getQizhengMonthlyEventWindowsRange(chart as never, 1984, 1985, 2025);
    const yearly = rollupQizhengYearlyWindows(monthly);
    const examYears = yearly
      .filter((w) => w.eventType === "EXAM_CERTIFICATION")
      .map((w) => w.year);
    expect(examYears).toContain(2002);
    // 窗结构：语证+科名星宫位可溯
    const w2002 = monthly.find((w) => w.year === 2002 && w.eventType === "EXAM_CERTIFICATION");
    expect(w2002).toBeDefined();
    expect((w2002?.evidence ?? []).some((s) => s.includes("科名十干配天元"))).toBe(true);
  });
});
