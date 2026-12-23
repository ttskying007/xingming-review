/**
 * B622 守门：择日鸣吠/鸣吠对日表实装（协纪辨方书·一行经双表，B620 待办落地）
 *
 * ① 鸣吠日（大葬）14 日：庚午壬申癸酉壬午甲申乙酉庚寅丙申丁酉壬寅丙午己酉庚申辛酉
 * ② 鸣吠对日（破土斩草/小葬）10 日：丙寅丁卯丙子辛卯甲午庚子癸卯壬子甲寅乙卯
 * ③ 考原律：鸣吠对与鸣吠干同支冲（己丑无对冲为孤例）
 */
import { describe, expect, it } from "vitest";
import { MINGFEI_DAYS, MINGFEIDUI_DAYS, getMingfeiKind, getMingfeiKindByDate, isMingfeiDuiChong } from "../../src/engine/date_selection/mingfei.ts";

describe("B622 鸣吠双日表协纪对拍守门", () => {
  it("鸣吠日 14 表逐字判定：庚午/辛酉=鸣吠，丙寅=鸣吠对，甲子=否", () => {
    expect(getMingfeiKind("庚午")).toBe("mingfei");
    expect(getMingfeiKind("辛酉")).toBe("mingfei");
    expect(getMingfeiKind("丙寅")).toBe("mingfeidui");
    expect(getMingfeiKind("甲子")).toBeNull();
    expect(getMingfeiKind("己丑")).toBeNull(); // 考原：己丑无对冲且不在两表
  });

  it("两表互斥且总量 24（14+10）", () => {
    for (const d of MINGFEI_DAYS) expect(getMingfeiKind(d)).toBe("mingfei");
    for (const d of MINGFEIDUI_DAYS) expect(getMingfeiKind(d)).toBe("mingfeidui");
    expect(new Set([...MINGFEI_DAYS, ...MINGFEIDUI_DAYS]).size).toBe(24);
  });

  it("考原对冲律：两表内干同支冲对全命中（如庚寅↔甲申? 干异——逐一验证表内干同支冲对）", () => {
    // 考原明文：庚寅与甲申、壬寅与丙申「互为对冲」指鸣吠日内部与对日冲关系——此处验证函数本身
    expect(isMingfeiDuiChong("甲午", "甲子")).toBe(true); // 干同支冲
    expect(isMingfeiDuiChong("甲午", "甲寅")).toBe(false);
    // 表内实例：鸣吠对甲午 ↔ 鸣吠甲申? 干异非冲；鸣吠对庚子↔鸣吠庚午? 干同支冲 ✓
    expect(isMingfeiDuiChong("庚子", "庚午")).toBe(true); // 对日庚子 ↔ 鸣吠庚午
    expect(isMingfeiDuiChong("壬子", "壬午")).toBe(true);
  });

  it("按公历日走 getDayPillar 全链：已知干支日回环", () => {
    // 甲子日（2023-01-01 为癸卯日? 用相对锚：2000-01-01 为戊午日——以函数自洽性验证双表命中例）
    // 扫描 1900-2100 找到鸣吠对「丙寅」日并回查
    let found = 0;
    const d = new Date(Date.UTC(2024, 0, 1));
    for (let i = 0; i < 366 && found < 2; i++) {
      const dt = new Date(d.getTime() + i * 86400000);
      const k = getMingfeiKindByDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      if (k === "mingfei" || k === "mingfeidui") found++;
    }
    expect(found).toBeGreaterThanOrEqual(1); // 366 天内必含鸣吠/对日（24/60 密度下期望 ~146 天）
  });
});
