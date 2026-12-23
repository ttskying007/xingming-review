/**
 * B644 守门：行年小限前端显示链锁（静态）
 * QizhengLiunianPanel：表格「小限」列（xiaoxianBranch ?? —）+ 详情头「· 小限X」。
 * 数据源：B643 接线 QizhengLiunianYear.xiaoxianBranch（命宫起逆行一年一宫）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("B644 行年小限显示链锁", () => {
  const src = readFileSync(new URL("../../src/components/visualizations/QizhengLiunianPanel.tsx", import.meta.url), "utf8");

  it("表格小限列 + 详情头小限段在案（数据链 QizhengLiunianYear.xiaoxianBranch）", () => {
    expect(src).toContain("小限");
    expect(src).toContain("y.xiaoxianBranch ?? \"—\"");
    expect(src).toContain("selected.xiaoxianBranch");
  });

  it("引擎接口字段与接线在案（防断链）", () => {
    const eng = readFileSync(new URL("../../src/engine/qizheng/qizheng_liunian_engine.ts", import.meta.url), "utf8");
    expect(eng).toContain("xiaoxianBranch?: string;");
    expect(eng).toContain("calculateXingnianXiaoxian(");
    expect(eng, "行年小限诀锚在档").toContain("一宫一岁逆移之");
  });
});
