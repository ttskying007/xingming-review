/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 三系审计批次30回归：果老星宗 CORE_RULES 原文校勘（对照 docs/古籍原文/张果星宗_殆知阁.txt）。
 * - GL_010 朝拱：originalText 与原文逐字一致（原「星向朝也」「由财」为错字/漏句，已按原文修正）
 * - GL_016-021 事项宫：originalText 改用原文真实段落（入门看法·强弱宫），自撰归纳移入 normalizedText
 */

import { describe, it, expect } from "vitest";
import { CORE_RULES } from "../../src/engine/core_rules";

const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
import { readFileSync } from "node:fs";

describe("果老星宗 CORE_RULES 原文校勘（批次30）", () => {
  const guolao = read("docs/古籍原文/张果星宗_殆知阁.txt").replace(/[\s，。、；：]/g, "");

  it("GL_010 朝拱：originalText 为原文逐字（诸星向朝/田财向朝/经纬向朝）", () => {
    const r = CORE_RULES.find((x) => x.ruleId === "XMSY_GL_010");
    expect(r).toBeDefined();
    expect(r!.originalText).toContain("向者诸星向朝也");
    expect(r!.originalText).toContain("如田财向朝");
    expect(r!.originalText).toContain("如经纬向朝");
    expect(r!.originalText).toContain("向者有情凶星又怕向");
    // 原文逐字存在于古籍全文（去标点比对）
    const probe = r!.originalText.replace(/[\s，。、；：]/g, "").slice(0, 20);
    expect(guolao).toContain(probe);
  });

  it("GL_016-021 事项宫：originalText 采用原文真实段落（强宫/弱宫定义），出处修正为入门看法", () => {
    const ids = [
      "XMSY_GL_016",
      "XMSY_GL_017",
      "XMSY_GL_018",
      "XMSY_GL_019",
      "XMSY_GL_020",
      "XMSY_GL_021",
    ];
    for (const id of ids) {
      const r = CORE_RULES.find((x) => x.ruleId === id);
      expect(r).toBeDefined();
      expect(r!.originalText).toContain("居强宫者旺");
      expect(r!.originalText).toContain("临弱宫者衰");
      expect(r!.chapter).toContain("入门看法");
      // 自撰归纳保留在 normalizedText，不冒充古籍原文
      expect(r!.normalizedText.length).toBeGreaterThan(0);
    }
    // 强弱宫定义原文逐字存在于古籍
    expect(guolao).toContain("强宫者谓命宫官禄田宅妻妾男女福德财帛".slice(0, 18));
    expect(guolao).toContain("居强宫者旺");
    expect(guolao).toContain("临弱宫者衰");
  });

  it("全部 CORE_RULES 均为 verified_paraphrase 诚实标注（无 verified_original 冒充）", () => {
    for (const r of CORE_RULES) {
      expect(r.sourceVerification).toBe("verified_paraphrase");
    }
    expect(CORE_RULES.length).toBe(21);
  });
});
