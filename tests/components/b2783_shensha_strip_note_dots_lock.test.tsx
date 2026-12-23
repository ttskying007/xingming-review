// @vitest-environment jsdom
/**
 * B2783 锁：流年列表条带注记浓缩点（B2779 诚实差距①消账）
 * 台账 六百四十四。
 * 语义：
 * 1. collectLiunianNoteGe 收集全部 {ge} 注记字段非空格名（22 字段）
 * 2. ShenshaStrip 每年格在神煞区下渲染注记点行（凶→rose/吉→emerald/其他→sky）
 * 3. >3 条折叠 +N；空注记年不渲染点行
 * 4. 浓缩为列表侧摘要，详情侧 QizhengLiunianPanel 保持全量（不删既有块）
 */
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ShenshaStrip, collectLiunianNoteGe } from "../../src/components/visualizations/QizhengVizEnhancements";
import type { QizhengLiunianYear } from "../../src/engine/qizheng/qizheng_liunian_engine";

function mkYear(year: number, patch: Partial<QizhengLiunianYear> = {}): QizhengLiunianYear {
  return {
    year,
    ganzhi: "甲子",
    shensha: [],
    ...patch,
  } as unknown as QizhengLiunianYear;
}

describe("B2783 流年条带注记浓缩点锁", () => {
  it("锁1：collectLiunianNoteGe 收集 22 字段 ge 非空项", () => {
    const y = mkYear(2024, {
      sihaoQinling: { ge: ["四耗侵凌", "八座空陷"], detail: "d", note: "n" },
      huoLuoJiBeiSiQiang: { ge: ["火罗计孛守四强"], detail: "d", note: "n" },
      luojiSige: { ge: [], detail: "d", note: "n" },
      tianyuanZongshu: { ge: ["天元玉册·历象无差"], detail: "d", note: "n" },
    } as Partial<QizhengLiunianYear>);
    const ges = collectLiunianNoteGe(y);
    expect(ges).toContain("四耗侵凌");
    expect(ges).toContain("八座空陷");
    expect(ges).toContain("火罗计孛守四强");
    expect(ges).toContain("天元玉册·历象无差");
    expect(ges).not.toContain("");
    expect(ges.length).toBe(4);
  });

  it("锁2：空注记年 collect 为空数组", () => {
    expect(collectLiunianNoteGe(mkYear(2025))).toEqual([]);
  });

  it("锁3：ShenshaStrip 渲染注记点行（凶 rose/吉 emerald/≤3 展示）", () => {
    const y = mkYear(2024, {
      sihaoQinling: { ge: ["八座空陷"], detail: "d", note: "n" },
      huoLuoJiBeiSiQiang: { ge: ["火罗计孛守四强"], detail: "d", note: "n" },
      tiandiQingning: { ge: ["天地清宁"], detail: "d", note: "n" },
    } as Partial<QizhengLiunianYear>);
    const { container, getByTitle } = render(<ShenshaStrip yearly={[y]} />);
    expect(getByTitle("八座空陷").className).toContain("rose");
    expect(getByTitle("火罗计孛守四强").className).toContain("emerald");
    expect(getByTitle("天地清宁").className).toContain("emerald");
    expect(container.querySelectorAll("[title]").length).toBeGreaterThanOrEqual(3);
  });

  it("锁4：>3 条折叠 +N；无注记年不渲染 border-t 点行", () => {
    const y4 = mkYear(2026, {
      luojiSige: { ge: ["a1", "b2", "c3", "d4", "e5"], detail: "d", note: "n" },
    } as Partial<QizhengLiunianYear>);
    const r4 = render(<ShenshaStrip yearly={[y4]} />);
    expect(r4.container.textContent).toContain("+2");
    const r0 = render(<ShenshaStrip yearly={[mkYear(2027)]} />);
    expect(r0.container.textContent).not.toContain("+");
  });

  it("锁5：源锚——collectLiunianNoteGe 22 字段+面板详情块未删（B2779 全量侧保持）", () => {
    const src = readFileSync(join(__dirname, "../../src/components/visualizations/QizhengVizEnhancements.tsx"), "utf-8");
    expect(src).toContain("collectLiunianNoteGe");
    expect((src.match(/y\.sihaoQinling/g) || []).length).toBeGreaterThanOrEqual(1);
    expect((src.match(/y\.huoLuoJiBeiSiQiang/g) || []).length).toBeGreaterThanOrEqual(1);
    const panel = readFileSync(join(__dirname, "../../src/components/visualizations/QizhengLiunianPanel.tsx"), "utf-8");
    expect(panel).toContain("sihaoQinling");
    expect(panel).toContain("huoLuoJiBeiSiQiang");
    expect(panel).toContain("tianyuanZongshu");
  });
});
