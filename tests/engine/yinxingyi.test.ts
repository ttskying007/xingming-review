/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 姓名音形义深度分析测试（G7.3c）
 * 覆盖：字典覆盖、声调平仄输出、音律对比、字形结构对比、性别契合、未知字降分。
 */

import { describe, it, expect } from "vitest";
import { analyzeYinXingYi, getYXYDictStats } from "../../src/engine/name/yinxingyi";

describe("姓名音形义分析", () => {
  it("常用姓名全字收录于内置字典", () => {
    const r = analyzeYinXingYi("王", "伟杰", "male");
    expect(r.chars).toHaveLength(3);
    for (const c of r.chars) {
      expect(c.known).toBe(true);
      expect(c.pinyin.length).toBeGreaterThan(0);
      expect(c.tone).toBeGreaterThan(0);
      expect(c.structure).not.toBe("未知");
    }
  });

  it("输出声调模式与平仄序列", () => {
    const r = analyzeYinXingYi("李", "婷婷", "female");
    expect(r.tonePattern).toMatch(/^\d-\d-\d$/);
    expect(r.pingze).toMatch(/^[平仄]-[平仄]-[平仄]$/);
    // 李(3仄) 婷(2平) 婷(2平)
    expect(r.tonePattern).toBe("3-2-2");
    expect(r.pingze).toBe("仄-平-平");
  });

  it("音律：声调起伏名得分高于全同调名", () => {
    // 王子涵：王2-子3-涵2（起伏）
    const varied = analyzeYinXingYi("王", "子涵");
    // 全同调名：丽丽(4-4) + 某姓氏
    const flat = analyzeYinXingYi("李", "丽丽");
    expect(varied.yinScore).toBeGreaterThan(flat.yinScore);
  });

  it("字形：结构多样名得分高于结构单一且笔画悬殊名", () => {
    // 王梓晨：王(独体) 梓(左右) 晨(上下) → 3 种结构
    const diverse = analyzeYinXingYi("王", "梓晨");
    // 江淑洁：江(左右) 淑(左右) 洁(左右) → 全左右结构
    const same = analyzeYinXingYi("江", "淑洁");
    expect(diverse.xingScore).toBeGreaterThan(same.xingScore);
    expect(diverse.xingNotes.some((n) => n.includes("多样"))).toBe(true);
  });

  it("字义与性别契合加分：男名刚健、女名柔美", () => {
    const male = analyzeYinXingYi("王", "志强", "male");
    expect(male.yiNotes.some((n) => n.includes("男命"))).toBe(true);
    const female = analyzeYinXingYi("李", "婉婷", "female");
    expect(female.yiNotes.some((n) => n.includes("女命"))).toBe(true);
    // 相同名字不同性别，契合方得分更高
    const mismatched = analyzeYinXingYi("李", "婉婷", "male");
    expect(female.yiScore).toBeGreaterThan(mismatched.yiScore);
  });

  it("未知字标记 known=false 且拉低音/义评分", () => {
    const r = analyzeYinXingYi("王", "龘龘");
    const unknown = r.chars.filter((c) => !c.known);
    expect(unknown.length).toBe(2);
    expect(r.yinNotes.some((n) => n.includes("不在音韵字典"))).toBe(true);
    expect(r.yiNotes.some((n) => n.includes("字义未收录"))).toBe(true);
    expect(r.overallScore).toBeLessThan(80);
  });

  it("字典覆盖统计合理（姓氏区 + 名字区）", () => {
    const stats = getYXYDictStats();
    expect(stats.total).toBeGreaterThan(250);
    expect(stats.surname).toBeGreaterThan(90);
    expect(stats.name).toBeGreaterThan(150);
    expect(stats.surname + stats.name).toBe(stats.total);
  });

  it("三通道评分均在 0-100 且总分加权", () => {
    const r = analyzeYinXingYi("欧阳", "子涵", "female");
    for (const s of [r.yinScore, r.xingScore, r.yiScore, r.overallScore]) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
    const weighted = Math.round(r.yinScore * 0.35 + r.xingScore * 0.3 + r.yiScore * 0.35);
    expect(r.overallScore).toBe(weighted);
    expect(r.suggestions.length).toBeGreaterThan(0);
  });
});
