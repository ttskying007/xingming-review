/**
 * 七强宫有曜/无曜测试（B107 深度文献差异化补全）
 *
 * 古籍来源：
 * - 《张果星宗》强宫定义（docs/古籍原文/张果星宗_殆知阁.txt:138）：
 *   「强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛」
 * - 《张果星宗》:360「禄主…宜在七强宫…主大富贵；如在五弱宫…主淹滞不遂」
 * - ★B331 换锚：《星学大成·玉衢真经》「七强无防贱堪言」（旧署《壁奥经》
 *   「七强无曜富难言」系 d5168.com 转录伪署＋讹字，语料「防」为替换字）
 *
 * 差异化：本命星格特征（extractQizhengFeatures）原无七强宫专项。
 * 补全：七强宫 ≥3 吉曜 → 强宫吉曜照临（富贵）；0 吉曜且有多曜落强宫 →
 * 七强无曜（贫贱）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { extractQizhengFeatures } from "../../src/engine/qizheng/qizheng_classic_link";

describe("七强宫有曜/无曜（B107）", () => {
  it("代码含《张果星宗》强宫定义与《星学大成·玉衢真经》换锚注释（B331）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_classic_link.ts"), "utf-8");
    expect(src).toContain("命宫、官禄、田宅、妻妾、男女、福德、财帛");
    expect(src).toContain("七强无防贱堪言"); // B331 换锚语料实文
    expect(src).not.toContain("七强无曜富难言：强宫"); // d5168 讹文活引用不得残留（头注勘误提及不算）
    expect(src).toContain("禄主宜在七强宫");
  });

  it("真实命例特征提取不抛错且含强宫判定类特征（或合理的无曜情形）", () => {
    const chart = generateAstroChart("1984-06-15 12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男", "未婚");
    const feats = extractQizhengFeatures(chart);
    expect(Array.isArray(feats)).toBe(true);
    // 至少有一个强宫相关特征或常规特征（命主/守命类）
    const qiang = feats.filter((f) => f.includes("七强"));
    const hasBase = feats.some((f) => f.includes("命主") || f.includes("守命") || f.includes("并明"));
    expect(hasBase).toBe(true);
    // 七强特征可有可无（取决于命盘），但一旦出现必是两语义之一
    for (const f of qiang) {
      expect(f.includes("吉曜照临") || f.includes("无曜富难言")).toBe(true);
    }
  });

  it("七强宫位集合含 7 宫（命/官禄/田宅/夫妻/男女/福德/财帛）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_classic_link.ts"), "utf-8");
    const m = src.match(/QI_QIANG = \[([^\]]+)\]/);
    expect(m).toBeTruthy();
    const list = m![1].split(",").map((x) => x.trim().replace(/"/g, ""));
    expect(list).toHaveLength(7);
    expect(list).toContain("命宫");
    expect(list).toContain("财帛");
    expect(list).toContain("官禄");
  });
});
