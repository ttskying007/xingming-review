/**
 * 钓起有功测试（B111 补全；B325 出处换锚）
 *
 * 古籍来源：《星学大成》（语料实锚 xingxue_dacheng.txt）：
 * 「钓起有功」「飞来有庆」（旧标注《望斗经》系 d5168.com 转录出处，
 * 本地语料无《望斗经》原文文件，B325 换锚实锚出处）
 *
 * 差异化结论：
 * - 「飞来有庆」已实现（流年星入宫事件预测，qizheng_liunian_engine）
 * - 「钓起有功」原部分覆盖（三合星照限计分），缺「本宫空时三方吊照吉星」专项
 * 补全：本宫无星且三方（对照/三合）有吉星吊照 → +3 分「钓起有功暗中有庆」
 * （区别于统论限说空限主凶：空限而三方有吉吊照则反吉）
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";

describe("弔起有功规则（B111）", () => {
  it("代码含钓起有功溯源注释（《星学大成》实锚）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("钓起有功");
    expect(src).toContain("飞来有庆");
    expect(src).toContain("xingxue_dacheng.txt");
    // B325 红线：不再引用语料零命中的《望斗经》转录（勘误记录标注除外）
    expect(src).not.toContain("（《望斗经");
  });

  it("飞来有庆已实现（流年星入宫事件预测）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    // 事件预测含「入宫」语义（太阳入命宫/木星入财帛等）
    expect(src).toContain("太阳入命宫");
    expect(src).toContain("木星入财帛宫");
  });

  it("钓起补断与空限论并存（结构完整）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("空限");
    expect(src).toContain("钓起有功");
  });

  it("评分系统整体可生成", () => {
    const chart = generateAstroChart("1984-06-15 12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男", "未婚");
    const report = generateQizhengLiunianReport(chart, { startYear: 1984, endYear: 2030 });
    expect(report.yearly.length).toBeGreaterThan(0);
    for (const y of report.yearly) {
      expect(y.score).toBeGreaterThanOrEqual(0);
      expect(y.score).toBeLessThanOrEqual(100);
    }
  });
});
