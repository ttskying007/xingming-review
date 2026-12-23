/**
 * 八字断语库出处诚实化审计测试（B133 编造页码/虚构章名废除）
 *
 * 背景（2026-09）：bazi_readings.ts 原 SOURCE_CHAPTER_MAP 以模板章名
 * （《子平真诠》卷三·论十神、《滴天髓》通神论·十神篇、《穷通宝鉴》卷一·总论）
 * 标注断语出处——经核对均非各书真实结构（子平真诠 48 篇无卷、滴天髓通神论
 * 无十神篇、穷通宝鉴十干分月）；calcSourceDetail 更按「每条约占 0.3 页」为每条
 * 断语编造「第X页·第Y段」伪精确出处。B133 已废除虚构结构，章名/页码一律
 * 「未核证」，仅保留书目级出处（source/sourceUrl）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { BAZI_READINGS } from "../../src/engine/bazi/bazi_readings.ts";

const src = readFileSync("src/engine/bazi/bazi_readings.ts", "utf-8");

describe("八字断语出处诚实化（B133）", () => {
  it("虚构目录结构与编造页码逻辑已废除", () => {
    expect(src).not.toContain("const SOURCE_CHAPTER_MAP");
    expect(src).not.toContain("interface SourceChapterInfo");
    expect(src).not.toContain("pageBase: number");
    // 编造页码的代码特征（pageOffset/pageNum/catInfo 均不得复现）
    expect(src).not.toContain("pageOffset");
    expect(src).not.toContain("const pageNum");
    expect(src).not.toContain("catInfo");
    // 模板章名不得再出现在断语出处标注路径
    expect(src).not.toContain("卷三·论十神");
    expect(src).not.toContain("通神论·十神篇");
    expect(src).not.toContain("卷一·总论");
  });

  it("BAZI_READINGS 出处字段为诚实标注（无编造页码/章名）", () => {
    expect(BAZI_READINGS.length).toBeGreaterThan(100);
    for (const r of BAZI_READINGS.slice(0, 60)) {
      expect(r.sourcePage).toBe("未核证（原编造页码已废除）");
      expect(r.sourceChapter).toContain("未核证");
      // 书目级出处保留
      expect(r.source.length).toBeGreaterThan(0);
    }
    // 全部断语的页码均未核证（不允许残留任何编造页码）
    const fabricated = BAZI_READINGS.filter(r => r.sourcePage.includes("第") && r.sourcePage.includes("页·"));
    expect(fabricated).toHaveLength(0);
  });

  it("sourceUrl 书目级链接保留", () => {
    const withUrl = BAZI_READINGS.filter(r => r.sourceUrl && r.sourceUrl.length > 0);
    expect(withUrl.length).toBeGreaterThan(50);
  });
});
