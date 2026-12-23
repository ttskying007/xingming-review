/**
 * B321 — 紫微十四主星宫位修饰库（ziwei_palace_modifiers.ts）对拍测试
 *
 * 消费方：ziwei_readings.getPalaceSpecificReading（L903 修饰叠加于亮度断语）。
 *
 * ★B321 审计结论：
 * 1. 数据完整性 168/168（14 主星×12 宫）无缺失/无重复/无空文本——探针实证。
 * 2. 头注无伪引，但原缺诚实化标注——168 条系后世通行斗数教材星情宫位总结
 *   （developer_note 性质），非古籍原文逐条对译；《全书》诸星论无「每星×每宫
 * 一句断」条目化明文。已补头注标注（红线 5 诚实化原则）。
 * 3. 修饰文本不参与评分（仅文本扩充），与古籍出处的亮度断语（verified_original）
 *    分层清晰，无出处混淆。
 */
import { describe, it, expect } from "vitest";
import {
  PALACE_MODIFIERS,
  findPalaceModifier,
  findPalaceModifiersByStar,
} from "../../src/engine/ziwei/ziwei_palace_modifiers.ts";
import { getPalaceSpecificReading } from "../../src/engine/ziwei/ziwei_readings.ts";

const MAIN_14 = ["紫微", "天机", "太阳", "武曲", "天同", "廉贞", "天府", "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军"];
const PALACES_12 = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];

describe("B321 数据完整性（14×12=168）", () => {
  it("总数 168 且每星恰 12 条", () => {
    expect(PALACE_MODIFIERS.length).toBe(168);
    for (const s of MAIN_14) {
      expect(findPalaceModifiersByStar(s).length).toBe(12);
    }
  });

  it("14 星×12 宫无缺失组合", () => {
    const missing: string[] = [];
    for (const s of MAIN_14) for (const p of PALACES_12) {
      if (!findPalaceModifier(s, p)) missing.push(`${s}/${p}`);
    }
    expect(missing).toEqual([]);
  });

  it("无重复（star+palace 键唯一）", () => {
    const keys = PALACE_MODIFIERS.map(m => `${m.star}/${m.palace}`);
    expect(new Set(keys).size).toBe(168);
  });

  it("星名/宫名均在合法集合内（无未知星、无错宫名）", () => {
    for (const m of PALACE_MODIFIERS) {
      expect(MAIN_14).toContain(m.star);
      expect(PALACES_12).toContain(m.palace);
    }
  });

  it("修饰文本非空且有实质内容（≥10 字）", () => {
    for (const m of PALACE_MODIFIERS) {
      expect(m.modifier.length).toBeGreaterThanOrEqual(10);
    }
  });

  it("未收录星返回 undefined/空数组（辅煞杂曜不在本库）", () => {
    expect(findPalaceModifier("火星", "命宫")).toBeUndefined();
    expect(findPalaceModifiersByStar("擎羊")).toEqual([]);
    expect(findPalaceModifier("紫微", "奴仆")).toBeUndefined(); // 旧宫名不入
  });
});

describe("B321 语义方向抽查（通行星情口径防漂移）", () => {
  it("紫微=帝星（尊贵系）、七杀=将星（刚毅系）、破军=耗星（变动系）、天梁=荫星（荫庇系）", () => {
    expect(findPalaceModifier("紫微", "命宫")!.modifier).toContain("帝王");
    expect(findPalaceModifier("七杀", "命宫")!.modifier).toContain("将星");
    expect(findPalaceModifier("破军", "命宫")!.modifier).toContain("耗星");
    expect(findPalaceModifier("天梁", "命宫")!.modifier).toContain("荫星");
  });

  it("每星十二宫文本各不相同（无复制粘贴漂移）", () => {
    for (const s of MAIN_14) {
      const texts = findPalaceModifiersByStar(s).map(m => m.modifier);
      expect(new Set(texts).size).toBe(12);
    }
  });

  it("疾厄宫条目含健康相关语义（该宫本职）", () => {
    for (const s of MAIN_14) {
      const m = findPalaceModifier(s, "疾厄")!.modifier;
      expect(/需防|注意|体质|健康|保养/.test(m)).toBe(true);
    }
  });
});

describe("B321 消费链（ziwei_readings 叠加）", () => {
  it("getPalaceSpecificReading：修饰追加于亮度断语后且 palaceModifier 字段回传", () => {
    const r = getPalaceSpecificReading("紫微", "庙", "官禄");
    expect(r).not.toBeNull();
    expect(r!.palaceModifier).toBe(findPalaceModifier("紫微", "官禄")!.modifier);
    expect(r!.general).toContain("帝星入官禄宫");
    expect(r!.general.startsWith("[官禄] ")).toBe(true);
  });

  it("亮度查不到（辅煞/未知亮度）返回 null——修饰不绕过古籍断语主链", () => {
    expect(getPalaceSpecificReading("火星", "庙", "命宫")).toBeNull();
  });

  it("宫位无修饰时 general 无追加段（降级路径自洽）", () => {
    // 火星亮度可查时（若有）——用紫微+不存在的旧宫名验证降级
    const r = getPalaceSpecificReading("紫微", "庙", "相貌");
    if (r) {
      expect(r.palaceModifier).toBe("");
      expect(r.general).not.toContain("——");
    }
  });
});

describe("B321 确定性", () => {
  it("查询函数纯函数：同参同果", () => {
    const a = JSON.stringify(getPalaceSpecificReading("天机", "旺", "财帛"));
    const b = JSON.stringify(getPalaceSpecificReading("天机", "旺", "财帛"));
    expect(a).toBe(b);
  });
});
