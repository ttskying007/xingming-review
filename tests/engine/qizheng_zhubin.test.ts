/**
 * 主宾欺破测试（B110 补全；B325 出处换锚＋引文勘误）
 *
 * 古籍来源：《星学大成》（xingxue_dacheng.txt 实锚）：
 * - 「主去欺賔为财为库尤还浊富賔来尅主作福作官宜守清贫相违则破相顺则成」
 *   （B325 勘误：旧 d5168.com 望斗经转录「尢还独富/宾来欺主」系讹字，
 *   语料实为「尤还浊富/宾来尅主」）
 * - 实例：「假如子宫命土为主木为賔木飞入主生春令是宾来尅主…俭假无情」
 *   （旧引「决无成立之人」系转录自加句，语料主宾段无此句，B325 删）
 *
 * 主=命主星（mingDuRuler），宾=限宫所临星曜；主克宾主富、宾克主主贵守清贫、
 * 相顺则成、相违则破。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";

describe("主宾欺破规则实现（B110）", () => {
  it("代码含主宾论溯源注释（《星学大成》实锚）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("主去欺宾");
    expect(src).toContain("宾来尅主");
    expect(src).toContain("相违则破");
    expect(src).toContain("尤还浊富");
    // B325 红线：不再以《望斗经》作为出处引用（reasons 括号锚定模式）
    expect(src).not.toContain("（《望斗经");
  });

  it("五行生克映射完备（OVERCOMES/GENERATES）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("ELEMENT_OVERCOMES_MAP");
    expect(src).toContain("ELEMENT_GENERATES_MAP");
  });

  it("评分系统整体可生成（主宾规则不破坏结构）", () => {
    const chart = generateAstroChart("1984-06-15 12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男", "未婚");
    const report = generateQizhengLiunianReport(chart, { startYear: 1984, endYear: 2030 });
    expect(report.yearly.length).toBeGreaterThan(0);
    for (const y of report.yearly) {
      expect(y.score).toBeGreaterThanOrEqual(0);
      expect(y.score).toBeLessThanOrEqual(100);
    }
  });

  it("主星五行有映射（命主星可参与生克判定）", () => {
    const chart = generateAstroChart("1984-06-15 12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男", "未婚");
    expect(chart.mingDuRuler).toBeTruthy();
  });
});
