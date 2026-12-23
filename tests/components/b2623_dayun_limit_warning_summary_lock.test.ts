import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const PANEL = () => readFileSync("src/components/visualizations/QizhengLiunianPanel.tsx", "utf-8");

describe("B2623 限运16法四注记大限段汇总", () => {
  it("① buildDayunMainlines 后新增 summarizeLimitWarnings 聚合 helper（四注记计数+最重年）", () => {
    const p = PANEL();
    expect(p).toContain("B2623 限运 16 法四注记大限段汇总");
    expect(p).toContain("function summarizeLimitWarnings(");
    expect(p).toContain("chongxianCount");
    expect(p).toContain("huangquanCount");
    expect(p).toContain("yunuCount");
    expect(p).toContain("shaxingCount");
    expect(p).toContain("daoxianCount");
    expect(p).toContain("worstYear");
    // 四注记字段接线（引擎产出字段）
    expect(p).toContain("y.taisuiChongxian");
    expect(p).toContain("y.yunuFandu");
    expect(p).toContain("y.shaxingJudao");
    expect(p).toContain("y.suijunGansha?.daoxian");
  });

  it("② 大限卡片折叠态汇总行：五类警示条件渲染+零警示不渲染（诚实化——不显示空计数）", () => {
    const p = PANEL();
    expect(p).toContain("B2623：限运 16 法四注记大限段汇总");
    expect(p).toContain("const total =");
    expect(p).toContain("if (total === 0) return null;");
    expect(p).toContain("冲限×{ws.chongxianCount}");
    expect(p).toContain("黄泉鬼门×{ws.huangquanCount}");
    expect(p).toContain("余奴犯度×{ws.yunuCount}");
    expect(p).toContain("杀星聚到×{ws.shaxingCount}");
    expect(p).toContain("赶杀倒限×{ws.daoxianCount}");
    expect(p).toContain("最重 {ws.worstYear.year} 年");
  });

  it("③ 语证锚与样式分档：汇总行沿用四行注记同色系（rose 重/amber 记位）", () => {
    const p = PANEL();
    // 黄泉鬼门 = amber（记位级），其余四类 = rose（警示级）；杀聚/倒限 font-medium 与流年行一致
    expect(p).toContain('"text-amber-400">黄泉鬼门×');
    expect(p).toContain('"text-rose-400">冲限×');
    expect(p).toContain('"text-rose-400">余奴犯度×');
    expect(p).toContain('className="text-rose-400 font-medium">杀星聚到×');
    expect(p).toContain('className="text-rose-400 font-medium">赶杀倒限×');
  });
});
