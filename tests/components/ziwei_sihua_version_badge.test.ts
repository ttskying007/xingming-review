/**
 * B519 守门：紫微四化版本诚实标注（北派/中州派/钦天门）。
 * sihuaVersion 影响四化星（庚干等版本差异），必须在面板标注口径。
 * ZiweiPanel 需完整 FullXMSYReport mock，此处用源码级断言锁住标注实现
 * （与 ziwei_patterns_honesty_audit 同风格），防止重构丢失。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const panelSrc = readFileSync(resolve(__dirname, "../../src/components/panels/ZiweiPanel.tsx"), "utf-8");

describe("B519 紫微四化版本标注", () => {
  it("ZiweiPanel 读取 sihuaVersion 并渲染三版本徽章文案", () => {
    expect(panelSrc).toContain("ziweiChart.sihuaVersion");
    expect(panelSrc).toContain("四化·北派");
    expect(panelSrc).toContain("四化·中州派");
    expect(panelSrc).toContain("四化·钦天门");
  });

  it("默认版本为北派（引擎 fallback 一致性）", () => {
    const engineSrc = readFileSync(resolve(__dirname, "../../src/engine/ziwei/ziwei_engine.ts"), "utf-8");
    expect(engineSrc).toContain('data.sihuaVersion ?? "beipai"');
  });
});
