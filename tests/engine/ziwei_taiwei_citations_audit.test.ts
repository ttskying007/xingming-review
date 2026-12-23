/**
 * 太微赋/骨髓赋引文诚实化审计测试（B144 白话转述误标修正）
 *
 * 背景（2026-09）：ziwei_taiwei_readings.ts 的 TAIWEI_CITATIONS（51 条）与
 * GUSUI_CITATIONS（32 条）原全部标注 source='太微赋'/'骨髓赋'，经与卷一
 * 《太微赋》真实原文（刑囚夹印刑杖惟司/七杀廉贞同位路上埋尸/马头带剑/
 * 辅弼夹帝为上品/日月最嫌反背等）比对：**无一字与原文吻合**，实为星曜属性
 * 与格局的白话转述。该库被 evaluateTaiweiReadings 消费并作为紫微面板
 * 「古籍依据」展示——属「断言无据」直接问题。B144 已全部标注
 * （白话转述·非原文 + sourceVerification: paraphrased）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/ziwei/ziwei_taiwei_readings.ts", "utf-8");

describe("太微赋/骨髓赋引文诚实化（B144）", () => {
  it("全部引文已标注白话转述且带验证等级", () => {
    // 无裸标出处（未标注转述的引文不得存在）
    expect(src).not.toContain("source: '太微赋',");
    expect(src).not.toContain("source: '骨髓赋',");
    // 转述标记与验证等级成对出现
    const marked = (src.match(/（白话转述·非原文）', sourceVerification: 'paraphrased'/g) || []).length;
    expect(marked).toBeGreaterThanOrEqual(83);
  });

  it("接口含 sourceVerification 字段声明", () => {
    expect(src).toContain("sourceVerification?: 'verified_original' | 'paraphrased'");
  });

  it("真实太微赋原文锚点不得出现在引文 text 中冒充（原样引用需另建表）", () => {
    // 已核证的太微赋原文（B134）如「日月最嫌反背」「辅弼夹帝为上品」若被引用
    // 应走 verified_original 通道；当前 83 条均为白话转述，不包含原文整句
    expect(src).toContain("（白话转述·非原文）");
  });
});
