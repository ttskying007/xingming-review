/**
 * 紫微十二宫安布审计测试（B114 深度文献审计）
 *
 * 《紫微斗数全书》卷二「安十二宫例」原文：
 * 「男女俱从逆转切忌莫顺去，一命宫、二兄弟、三妻妾、四子女、五财帛、
 *  六疾厄、七迁移、八奴仆、九官禄、十田宅、十一福德、十二父母」
 *
 * 审计结论（2026-09）：
 * - 【B229 勘误】B114 原结论有误：`PALACE_NAMES[mod(i-mingGong,12)]` 随地支顺行递增
 *   （命宫+1=兄弟），实为**顺布**，与全书「男女俱从逆转切忌莫顺去」相反；
 *   iztro PALACES 序（soul+1=父母Palace→兄弟=soul-1）同证逆布。
 *   B229 已改为 `PALACE_NAMES[mod(mingGong-i,12)]` 逆布（兄弟=P-1、父母=P+1）。
 * - 宫序（命兄弟妻妾子女财疾迁奴官田福德父）与全书一致
 * - hepan 宫序亦一致（第八宫**规范名统一为「交友」**，B1006；《全书》旧称「奴仆」，合盘旧用「仆役」）
 */
import { describe, it, expect } from "vitest";
import { PALACE_NAMES } from "../../src/engine/ziwei/ziwei_palace_config.ts";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

describe("十二宫安布（紫微全书安十二宫例）", () => {
  it("宫序与全书一致（命兄弟妻妾子女财疾迁奴官田福德父）", () => {
    // 交友=奴仆异名（全书作奴仆）
    const normalized = PALACE_NAMES.map((n) => (n === "交友" || n === "仆役" ? "奴仆" : n));
    expect(normalized).toEqual([
      "命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄",
      "迁移", "奴仆", "官禄", "田宅", "福德", "父母",
    ]);
  });

  it("命宫起逆布：地支逆行一支应安兄弟宫、顺行一支应安父母宫（B229 勘误）", () => {
    // 构造命宫在寅(2)的盘：逆布下地支子(1)=兄弟、卯(3)=父母（全书「男女俱从逆转」）
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 6,
      yearGan: "甲", yearZhi: "子", gender: "male", ziweiMode: "sanhe",
    });
    const mingIdx = chart.palaces.findIndex((p) => p.name === "命宫");
    expect(mingIdx).toBeGreaterThanOrEqual(0);
    // 逆行一支（地支减一）应为兄弟（全书「二兄弟」从命宫逆转）
    const prevIdx = (mingIdx - 1 + 12) % 12;
    expect(chart.palaces[prevIdx].name).toBe("兄弟");
    // 顺行一支（地支加一）应为父母（全书「十二父母」逆转最末位）
    const nextIdx = (mingIdx + 1) % 12;
    expect(chart.palaces[nextIdx].name).toBe("父母");
  });

  it("hepan 宫序亦一致（第八宫规范名为「交友」，B1006）", () => {
    const fs = require("node:fs");
    const src = fs.readFileSync("src/engine/ziwei/ziwei_hepan.ts", "utf-8");
    const m = src.match(/PALACE_NAMES = \[([^\]]+)\]/);
    expect(m).toBeTruthy();
    expect(m![1]).toContain("兄弟");
    // B1006：与引擎主流命名统一为「交友」（旧「仆役」仅保留为兼容 case 别名）
    expect(m![1]).toContain("交友");
    expect(m![1]).not.toContain("仆役");
    expect(m![1]).toContain("父母");
  });
});
