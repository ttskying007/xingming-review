/**
 * B407 古籍命例对拍 — 《张果星宗·天狗论》案例（外部权威锚）
 *
 * 语料原文（zhangguo_xingzong.txt L1219）：
 *   「一坐天狗无子。如癸酉年五月未时命坐角。丁酉日者，木月同度在室，有子无官；
 *    戊戌日者，月躔壁水，有官无子。」
 *
 * 对拍结论（本批审计定谳）：
 * 1. 「命坐角」锚成立：丁酉/戊戌日 = 1993-07-15/16（1993 癸酉年农历五月廿六/廿七，
 *    日柱扫频实证），未时早段（13:00-13:30）命度躔角宿——与 B405 升度式一致。
 *    ★反向验证：旧降度公式使命度恒偏 −180°（落壁/奎区），任何时刻都不可能「坐角」
 *    ——本案例为 B405 修复框架的正面外部证据。
 * 2. 「木月同度在室」判讹（拟例/传抄讹误，不作硬锚）：农历五月廿六/廿七的月黄经
 *    = 太阳黄经(89~117°) + 305°/317° ≈ 25~50°（胃/昴/毕天区），天文上不可能在
 *    室宿（335~352°）——任何癸酉年均如此。引擎月躔昴/毕为天文正确（新月=初一
 *    月日同经、逐日 +12.2° 推算自洽），且 B400-B404 历算已过 Meeus/HORIZONS 锚。
 * 3. 命坐角非唯一定日锚：五月十五-廿七未时命度均可扫过角宿区（太阳 89~112° →
 *    未时升度 181~205°），故本测试锁「一致性」而非「唯一定日」。
 * 4. 地点未知，取中原开封（114.3/34.8）；未时取时辰早段 13:00（角宿窗口 13:00-13:40）。
 */
import { describe, expect, it } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";

function buildCase(date: string, hour: string) {
  return generateAstroChart(`${date} ${hour}:00`, 114.3, 34.8, {}, "Asia/Shanghai", "男", "未婚") as unknown as {
    mingDuName: string;
    palaces: Record<string, { branchPalace: string }>;
    stars: Record<string, { mansionName: string; mansionDegreeIn宿: number }>;
  };
}

describe("B407 《张果星宗》癸酉年天狗案例对拍（B405 框架外部验证）", () => {
  const 丁酉日 = "1993-07-15"; // 1993 癸酉年农历五月廿六
  const 戊戌日 = "1993-07-16"; // 五月廿七

  it("古籍锚「命坐角」：两日未时早段命度均躔角宿", () => {
    for (const d of [丁酉日, 戊戌日]) {
      const c = buildCase(d, "13:00");
      expect(c.mingDuName, `${d} 13:00 命度宿应为角（古籍「五月未时命坐角」）`).toBe("角");
      // 角宿区间 [Spica of-date 1993 ≈203.6°, +12°]：旧降度值(−180°)落壁/奎区必不坐角
    }
  });

  it("命度对时辰敏感（未时内角→亢→氐），坐角窗口在未时早段", () => {
    expect(buildCase(丁酉日, "13:30").mingDuName).toBe("角");
    expect(buildCase(丁酉日, "14:00").mingDuName).toBe("亢");
    expect(buildCase(丁酉日, "15:00").mingDuName).toBe("氐");
  });

  it("月躔锁天文真值：丁酉日昴 / 戊戌日毕（B400-B404 Meeus 锚链回归锁）", () => {
    // 古籍「室/壁水」经天文约束分析判讹（农历五月下旬月必在胃昴毕区），
    // 此处锁定引擎天文真值为回归锚，防未来历算改动漂移
    const ding = buildCase(丁酉日, "13:00");
    const wu = buildCase(戊戌日, "13:00");
    expect(ding.stars["太阴"].mansionName).toBe("昴");
    expect(wu.stars["太阴"].mansionName).toBe("毕");
    // 木星两日同躔轸（1993-07 木星黄经 ≈195-200°，轸宿区）——「木月同度」不成立佐证
    expect(ding.stars["木星"].mansionName).toBe("轸");
    expect(wu.stars["木星"].mansionName).toBe("轸");
  });

  it("命宫支：未时早段命宫在辰宫（角宿属辰宫天区，B396 宫映射直配）", () => {
    expect(buildCase(丁酉日, "13:00").palaces["命宫"].branchPalace).toBe("辰");
  });
});
