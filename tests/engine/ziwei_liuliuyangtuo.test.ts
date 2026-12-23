/**
 * 紫微流禄流羊流陀测试（B116 深度文献补全）
 *
 * 古籍来源：《紫微斗数全书》卷二「安流禄流羊流陀诀」（zwds_full.txt）：
 * 「安流禄流羊流陀诀 论流年太岁 假如己丑流年流禄在午、流羊在未、流陀在巳」
 * —— 流禄=流年干禄存位（己禄午），流羊=禄+1、流陀=禄-1。
 */
import { describe, it, expect } from "vitest";
import { calcLiuLiuYangTuo, liunianGanOfYear } from "../../src/engine/ziwei/ziwei_liuliuyangtuo.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("流禄流羊流陀（全书安流禄流羊流陀诀）", () => {
  it("己年流禄在午、流羊未、流陀巳（诀例）", () => {
    const r = calcLiuLiuYangTuo("己");
    expect(r.liuLu).toBe(6);   // 午
    expect(r.liuYang).toBe(7); // 未
    expect(r.liuTuo).toBe(5);  // 巳
  });

  it("甲年流禄寅、流羊卯、流陀丑", () => {
    const r = calcLiuLiuYangTuo("甲");
    expect(r.liuLu).toBe(2);
    expect(r.liuYang).toBe(3);
    expect(r.liuTuo).toBe(1);
  });

  it("流禄=流年干禄存位（与安禄存诀一致）", () => {
    // 丙戊巳、丁己午、壬亥、癸子
    expect(calcLiuLiuYangTuo("丙").liuLu).toBe(5); // 巳
    expect(calcLiuLiuYangTuo("戊").liuLu).toBe(5);
    expect(calcLiuLiuYangTuo("丁").liuLu).toBe(6); // 午
    expect(calcLiuLiuYangTuo("壬").liuLu).toBe(11); // 亥
    expect(calcLiuLiuYangTuo("癸").liuLu).toBe(0);  // 子
  });

  it("liunianGanOfYear 公历年转天干", () => {
    expect(liunianGanOfYear(2024)).toBe("甲");
    expect(liunianGanOfYear(2025)).toBe("乙");
    expect(liunianGanOfYear(1984)).toBe("甲");
  });
});

describe("接入流年事件引擎（源码溯源）", () => {
  it("ziwei_monthly_event 含流羊/流陀降权与全书注释", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/ziwei/ziwei_monthly_event.ts"), "utf-8");
    expect(src).toContain("calcLiuLiuYangTuo");
    expect(src).toContain("流羊");
    expect(src).toContain("安流禄流羊流陀诀");
    expect(src).toContain("流年禄神加临");
  });
});
