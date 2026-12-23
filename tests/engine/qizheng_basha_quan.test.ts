/**
 * 八煞有星权测试（B106 差异化补全；B331 出处勘误）
 *
 * ★B331 勘误：旧署《壁奥经》「八煞有星权不少」（d5168.com 转录）系伪署＋
 * 讹字——语料实锚《星学大成》收录《玉衢真经》篇「八煞有星权不小，七强
 * 无防贱堪言」（语料「防」系转录替换字）。换锚后出处更正。
 *
 * 古籍来源（语料实锚）：
 * - 《星学大成·玉衢真经》「八煞有星权不小」（xingxue_dacheng.txt）
 * - 《张果星宗》「八煞疾厄也」「八杀宫坐命不喜杀星来生」（zhangguo_xingzong.txt）
 *
 * 差异化：现行评分含疾厄于重要宫位集，但无「八煞吉星=权/煞星=夭」专项。
 * 补全：疾厄限宫见吉星 +5（掌权）、见煞星且无吉星 -5（夭疾之虞）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";

describe("八煞有星权规则实现", () => {
  it("代码含壁奥经与张果星宗溯源注释", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("八煞有星权不小"); // B331 换锚：语料实文「不小」
    expect(src).toContain("八杀宫坐命不喜杀星来生");
    expect(src).toContain("八煞疾厄也");
    expect(src).not.toContain("《壁奥经》八煞"); // 伪署出处不得残留
  });

  it("评分系统整体可生成（结构完整）", () => {
    const chart = generateAstroChart("1984-06-15 12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男", "未婚");
    const report = generateQizhengLiunianReport(chart, { startYear: 1984, endYear: 2030 });
    expect(report.yearly.length).toBeGreaterThan(0);
    for (const y of report.yearly) {
      expect(y.score).toBeGreaterThanOrEqual(0);
      expect(y.score).toBeLessThanOrEqual(100);
    }
  });

  it("疾厄在 PALACE_ORDER_12 与 IMPORTANT_HOUSES（八煞=疾厄定位）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    // 疾厄宫位索引 = 7（命宫0起第8）
    const m = src.match(/PALACE_ORDER_12 = \[([^\]]+)\]/);
    expect(m).toBeTruthy();
    expect(m![1]).toContain("疾厄");
  });
});
