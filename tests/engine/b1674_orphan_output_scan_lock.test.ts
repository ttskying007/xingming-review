/**
 * B1674 反孤儿产出扫描锁（⑥前端显示遗漏——计算了但没显示的根除）
 *
 * 背景：反向扫描发现 bazi_runner 计算产出但 FullXMSYReport 无字段、全链零消费的
 * 孤儿字段：dayunFullReport / gufaFemaleResult / gufaFumingResult（annualReadings/timing
 * 经子对象合法传递，白名单豁免）。本批接通三键显示（BaziPanel 三区块 + explorer DEEP_FIELDS），
 * 并固化反孤儿不变式：runner 赋值键 ⊆ report 字段 ∪ 白名单。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const RUNNER = readFileSync("src/engine/runners/bazi_runner.ts", "utf-8");
const TYPES = readFileSync("src/engine/types.ts", "utf-8");
const EXPL = readFileSync("src/components/report/ReportDataExplorerSection.tsx", "utf-8");
const PANEL = readFileSync("src/components/panels/BaziPanel.tsx", "utf-8");

/** 经子对象/间接通道合法传递的键（不进 FullXMSYReport 顶层） */
const WHITELIST = new Set(["annualReadings", "timing"]);

describe("B1674 反孤儿产出扫描锁", () => {
  it("锁1 runner 赋值键 ⊆ FullXMSYReport 字段 ∪ 白名单（无孤儿）", () => {
    const assigned = new Set([...RUNNER.matchAll(/result\.(\w+)\s*=/g)].map((x) => x[1]));
    const m = TYPES.match(/export interface FullXMSYReport \{([\s\S]*?)\n\}/);
    expect(m).toBeTruthy();
    const fields = new Set([...m![1].matchAll(/^ {2}(\w+)\?:/gm)].map((x) => x[1]));
    const orphans = [...assigned].filter((k) => !fields.has(k) && !WHITELIST.has(k));
    expect(orphans, "孤儿产出（计算了但无显示出口）: " + orphans.join(",")).toEqual([]);
  });

  it("锁2 三孤儿键已接通出口（types+explorer+panel）", () => {
    for (const k of ["gufaFumingResult", "gufaFemaleResult", "dayunFullReport"]) {
      expect(new RegExp(`^ {2}${k}\\?:`, "m").test(TYPES), `types 缺 ${k}`).toBe(true);
      expect(EXPL).toContain(`['${k}'`);
      expect(PANEL).toContain(k);
    }
  });

  it("锁3 gufaFemaleResult 仅女命触发（runner gender 门控在位）", () => {
    expect(RUNNER).toMatch(/analyzeGufaFemale/);
    expect(RUNNER).toMatch(/mappedGender\s*===\s*["']female["'][\s\S]{0,80}analyzeGufaFemale/);
  });
});
