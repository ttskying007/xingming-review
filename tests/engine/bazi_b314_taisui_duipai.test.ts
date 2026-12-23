/**
 * B314 — 太岁规则引擎对拍测试（bazi_taisui.ts）
 *
 * 权威基准：《三命通会·论太岁》（sanming_tonghui.txt L360）、
 * 《命理探源》（mingli_tanyuan.txt L585）、《珞琭子赋注》（luoluzi_fuzhu.txt L81）。
 *
 * B314 校勘四处：
 * 1. 岁运并临（规则1）：语料明文「如甲子流年又是甲子运谓之岁运并临，
 *    独羊刃七煞为凶，财官印绶亦吉。经云岁运并临灾殃立至，此指羊刃言也」——
 *    旧实现 severity=0 仅笼统翻倍，未实现并临柱十神方向判定。
 *    修复：七煞/羊刃（流年支为日主帝旺位）并临 → 凶；财官印绶并临 → 吉；
 *    比劫食伤 → 不定向 0。翻倍放大逻辑保留（主函数）。
 * 2. 日犯岁君（规则2）：语料「大抵日犯岁君在五阳干则重在五阴干则轻」——
 *    旧固定 -15。修复：阳干日主 -15、阴干日主 -8。
 * 3. 返吟（规则4）：语料「冲命一辰曰反吟」（珞琭子赋注）——反吟只要求
 *    地支相冲，旧实现要求天克地冲过窄。修复：支冲即触发 -9，
 *    天干交克（天克地冲，近征太岁义）加重 -14。
 * 4. 伏吟（规则5）语义错置（红线）：流年与日柱天同地同在《三命通会》为
 *    「真太岁/日年相并」：「君子得之谓之君臣庆会，其年利奏对有面君之喜；
 *    若当省士人得之有登荐仕进之象……常俗小人遇之最为不善」——
 *    旧判一律凶引「反吟伏吟哭泣淋淋」与原文相悖。修复：识别为
 *    「日年相并（真太岁）」，effect 中、severity -4（贵贱/用神和协判定
 *    未自动化，developer_note 标注）。
 *
 * 未实现而登记（语料有明文，需全局四柱分析）：真太岁贵贱自动化中的
 *   「转趾煞天同地冲」子型与「若生时相和为灾稍轻」时柱维度（二者另行登记）。
 * 已补：五行有救/四柱有情解灾（B424b，见 bazi_b424b_taisui_rescue_duipai.test.ts）、
 * 晦气合灾重/灾轻方向（B424c，见 bazi_b424c_huiqi_direction_duipai.test.ts）、
 * 真太岁「大运干支与太岁相和相顺/刑冲破害」贵贱自动化（B424d，
 * 见 bazi_b424d_taisui_dignity_duipai.test.ts：冲突凶 -12 / 相和吉 +6 / 无涉中性 -4）。
 */
import { describe, it, expect } from "vitest";
import { analyzeTaisui, analyzeDayunChangsheng } from "../../src/engine/bazi/bazi_taisui.ts";
import type { PillarData } from "../../src/engine/bazi/bazi_engine.ts";

const day = (gan: string, zhi: string): PillarData => ({ gan, zhi } as PillarData);
const findRule = (rules: { name: string }[], kw: string) => rules.find(r => r.name.includes(kw));

describe("B314 岁运并临（独羊刃七煞为凶，财官印绶亦吉）", () => {
  it("并临柱为七杀 → 凶（甲日见庚申）", () => {
    // 甲日主，流年大运庚申：庚=七杀
    const r = analyzeTaisui(day("甲", "子"), "庚申", "庚申");
    const r1 = findRule(r.rules, "岁运并临");
    expect(r1).toBeDefined();
    expect(r1!.effect).toBe("凶");
    expect(r1!.severity).toBe(-14);
    expect(r1!.source).toContain("独羊刃七煞为凶");
  });

  it("并临柱带羊刃（流年支为日主帝旺位）→ 凶（庚日见庚酉）", () => {
    const r = analyzeTaisui(day("庚", "午"), "庚酉", "庚酉");
    const r1 = findRule(r.rules, "岁运并临");
    expect(r1).toBeDefined();
    expect(r1!.severity).toBe(-14);
    expect(r1!.condition).toContain("羊刃");
  });

  it("并临柱为财官印绶 → 反吉（甲日见癸酉，癸=正印）", () => {
    const r = analyzeTaisui(day("甲", "子"), "癸酉", "癸酉");
    const r1 = findRule(r.rules, "岁运并临");
    expect(r1).toBeDefined();
    expect(r1!.effect).toBe("吉");
    expect(r1!.severity).toBe(12);
  });

  it("并临柱为比肩 → 不定向 0，仅放大其他规则", () => {
    const r = analyzeTaisui(day("甲", "子"), "甲子", "甲子");
    const r1 = findRule(r.rules, "岁运并临");
    expect(r1).toBeDefined();
    expect(r1!.severity).toBe(0);
    // 放大：其他规则（日年相并 -4）×2
    expect(r.totalEffect).toBe(-8);
  });

  it("非并临 → 不触发", () => {
    const r = analyzeTaisui(day("甲", "子"), "甲子", "丙寅");
    expect(findRule(r.rules, "岁运并临")).toBeUndefined();
  });
});

describe("B314 日犯岁君（五阳干重五阴干轻）", () => {
  it("阳干日主犯岁 → -15（甲日克戊年）", () => {
    const r = analyzeTaisui(day("甲", "子"), "戊辰", "丙子");
    const r2 = findRule(r.rules, "日犯岁君");
    expect(r2).toBeDefined();
    expect(r2!.severity).toBe(-15);
    expect(r2!.source).toContain("五阳干则重");
  });

  it("阴干日主犯岁 → -8（乙日克戊年）", () => {
    const r = analyzeTaisui(day("乙", "丑"), "戊辰", "丙子");
    const r2 = findRule(r.rules, "日犯岁君");
    expect(r2).toBeDefined();
    expect(r2!.severity).toBe(-8);
  });
});

describe("B314 返吟（冲命一辰曰反吟）", () => {
  it("仅地支冲（甲子日逢丙午年）→ 触发 -9", () => {
    // 丙火不克甲木（木生火），仅子午冲
    const r = analyzeTaisui(day("甲", "子"), "丙午", "丙子");
    const r4 = findRule(r.rules, "返吟");
    expect(r4).toBeDefined();
    expect(r4!.name).toBe("返吟");
    expect(r4!.severity).toBe(-9);
    expect(r4!.source).toContain("冲命一辰曰反吟");
  });

  it("天克地冲（甲子日逢庚午年）→ 加重 -14", () => {
    const r = analyzeTaisui(day("甲", "子"), "庚午", "丙子");
    const r4 = findRule(r.rules, "返吟");
    expect(r4).toBeDefined();
    expect(r4!.name).toContain("天克地冲");
    expect(r4!.severity).toBe(-14);
  });

  it("无支冲 → 不触发（甲子日逢丙辰年）", () => {
    const r = analyzeTaisui(day("甲", "子"), "丙辰", "丙子");
    expect(findRule(r.rules, "返吟")).toBeUndefined();
  });
});

describe("B314 日年相并（真太岁，非笼统伏吟凶）", () => {
  it("甲子日逢甲子流年 → 真太岁，effect 中、severity -4", () => {
    const r = analyzeTaisui(day("甲", "子"), "甲子", "丙寅");
    const r5 = findRule(r.rules, "日年相并");
    expect(r5).toBeDefined();
    expect(r5!.effect).toBe("中");
    expect(r5!.severity).toBe(-4);
  });

  it("断语含原文两层（君子君臣庆会 / 常人最为不善）", () => {
    const r = analyzeTaisui(day("甲", "子"), "甲子", "丙寅");
    const r5 = findRule(r.rules, "日年相并")!;
    expect(r5.description).toContain("君臣庆会");
    expect(r5.description).toContain("最为不善");
    expect(r5.source).toContain("日年相并");
  });
});

describe("B314 主流程与稳定输出", () => {
  it("totalEffect 钳制在 [-30, 30]", () => {
    // 极端凶：庚午日主见庚午并临（羊刃-14）+ 日年相并(-4)，叠加帝旺+15 后翻倍再叠加
    const r = analyzeTaisui(day("庚", "酉"), "庚戌", "庚戌");
    expect(r.totalEffect).toBeGreaterThanOrEqual(-30);
    expect(r.totalEffect).toBeLessThanOrEqual(30);
  });

  it("无特殊关系 → 平稳文案", () => {
    // 甲子日 丙戌年 辛未运：丙食神不克甲、戌子无冲；未为甲墓（非长生/临官/帝旺/衰病/死绝）、辛非并临；辛克甲属流年规则需辛为流年干——此处辛在大运不触发岁伤日干
    const r = analyzeTaisui(day("甲", "子"), "丙戌", "辛未");
    expect(r.summary).toContain("无特殊关系");
  });

  it("确定性输出", () => {
    const a = analyzeTaisui(day("甲", "子"), "庚午", "丙子");
    const b = analyzeTaisui(day("甲", "子"), "庚午", "丙子");
    expect(a).toEqual(b);
  });
});

describe("B314 大运十二长生阶段断语", () => {
  it("长生 → 创建作新 +6；死 → -8", () => {
    expect(analyzeDayunChangsheng("甲", "亥").effect).toBe(6);
    expect(analyzeDayunChangsheng("甲", "午").stage).toBe("死");
    expect(analyzeDayunChangsheng("甲", "午").effect).toBe(-8);
  });
});
