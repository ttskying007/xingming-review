/**
 * B343 果老格局库（guolao_patterns.ts）首审计对拍测试
 *
 * 语料锚：docs/gj/txt/zhangguo_xingzong.txt（《张果星宗》）、xingxue_dacheng.txt（《星学大成》）。
 *
 * B343 审计结论：
 * 1. 出处红线修复（B144 同型）：原 48 条全部标注「《果老星宗·XXX格》」式逐格章节名，
 *    语料中无此命名体系（语料格局篇为【十一曜定格】【贵格】【灵台星格】等统称）。
 *    全语料目录对拍：仅 10 条格局名可锚（张果星宗 6 + 星学大成 4），其余 38 条
 *    source 已诚实化为「格局体系演绎（名未见于现有语料）」。
 * 2. negate 条件语义经探针实证正确（evaluateCondition 末尾翻转）——此前静态审计
 *    疑似「囚死式反转」为误报，本测试锁定双向真值表防未来漂移（B339 先例）。
 * 3. 语义偏差登记不改（红线 4）：火土同宫两义、木火通明归类、五星连珠同宫收敛、
 *    金水相涵冬生限定缺失、五星朝元与五星连珠 conditions 相同——见台账 B343 行。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { GUOLAO_PATTERNS_PRIV, detectGuolaoPatterns } from "../../src/engine/guolao_patterns";
import { generateAstroChart } from "../../src/engine/processor_natal";
import type { AstroChart } from "../../src/engine/types";

const ZG = readFileSync(new URL("../../docs/gj/txt/zhangguo_xingzong.txt", import.meta.url), "utf8");
const XD = readFileSync(new URL("../../docs/gj/txt/xingxue_dacheng.txt", import.meta.url), "utf8");

// 语料直锚句（B343 勘证原文）
const ZG_ANCHORS = [
  "日月夹命：日月夹命宫，日月夹命主", // 十一曜定格·日月合格
  "金水相涵：冬生金", // 十一曜定格·五星合格
  "谓之木火通明", // 岁星交会·聿斯经
  "火土同宫主性凶，夜荧昼土福偏隆", // 荧惑交会·聿斯经（两义）
  "五星连珠：五星不必同宫", // 灵台星格
  "会：会者，诸星聚一宫一度也", // 通元赋·十二字诀
];
const XD_ANCHORS = [
  "恩星守命必然富贵双全",
  "官禄主入命宫须添福",
  "火星在巳谓之难星入命",
  "计都临命照性", // 后接 OCR 私有区字符，拆短锚
  "背祖身孤立",
];

describe("B343 语料直锚（10 条可锚格局名）", () => {
  it("张果星宗 6 条锚句逐字存在", () => {
    for (const a of ZG_ANCHORS) expect(ZG, `锚句 ${a}`).toContain(a);
  });
  it("星学大成 4 条锚句逐字存在", () => {
    for (const a of XD_ANCHORS) expect(XD, `锚句 ${a}`).toContain(a);
  });
});

describe("B343 出处诚实化锁（红线 5）", () => {
  it("48 条全部不再标注虚构逐格章节名「《果老星宗·XXX》」", () => {
    for (const p of GUOLAO_PATTERNS_PRIV) {
      expect(p.source, p.name).not.toMatch(/^《(果老星宗|天步真原)·[^》]+》$/);
    }
  });

  it("source 三类分布：10 直锚 + 36 果老演绎 + 2 天步真原演绎", () => {
    const anchored = GUOLAO_PATTERNS_PRIV.filter((p) => p.source.includes("直锚"));
    expect(anchored.length).toBe(10);
    const deduced = GUOLAO_PATTERNS_PRIV.filter((p) => p.source.includes("格局体系演绎"));
    expect(deduced.length).toBe(36);
    const tb = GUOLAO_PATTERNS_PRIV.filter((p) => p.source.includes("《天步真原》格局演绎"));
    expect(tb.length).toBe(2);
  });

  it("直锚条目书名+篇名对应正确", () => {
    const byName = new Map(GUOLAO_PATTERNS_PRIV.map((p) => [p.name, p.source]));
    expect(byName.get("日月夹命")).toContain("十一曜定格·日月合格");
    expect(byName.get("金水相涵")).toContain("十一曜定格·五星合格");
    expect(byName.get("木火通明")).toContain("岁星交会");
    expect(byName.get("火土同宫")).toContain("荧惑交会");
    expect(byName.get("五星连珠")).toContain("灵台星格");
    expect(byName.get("星聚一宫")).toContain("通元赋");
    expect(byName.get("恩星守命")).toContain("星学大成");
    expect(byName.get("官禄主入命")).toContain("星学大成");
    expect(byName.get("难星入命")).toContain("星学大成");
    expect(byName.get("计都临命")).toContain("星学大成");
  });

  it("语义偏差登记锁：source 内含登记标注（防漂移）", () => {
    const byName = new Map(GUOLAO_PATTERNS_PRIV.map((p) => [p.name, p.source]));
    expect(byName.get("火土同宫")).toContain("两义直锚"); // 昼夜/强宫条件未实装
    expect(byName.get("五星连珠")).toContain("过度收敛"); // 语料不必同宫
    expect(byName.get("金水相涵")).toContain("冬生限定未实装");
    expect(byName.get("难星入命")).toContain("泛化");
  });
});

describe("B343 检测行为锁（negate 语义探针实证）", () => {
  // 手工最小盘：函数仅读 stars[*].{branchPalace, derivedHouse, lifePalaceName,
  // brightness, retrograde}、mingDuRuler、ennYongChouNan、palaces（宫主星查询）
  const HOUSES = ["命宫", "财帛", "疾厄", "福德", "官禄", "田宅", "夫妻", "男女"] as const;
  const mkChart = (luoInMing: boolean): AstroChart =>
    ({
      mingDuRuler: "太阳",
      shenDuRuler: "土星",
      palaces: Object.fromEntries(HOUSES.map((h) => [h, { rulerStar: "太阳" }])),
      ennYongChouNan: {
        tiStar: "太阳", tiElement: "火",
        enStars: ["木星"], yongStars: ["火星"], xieStars: ["土星"], chouStars: ["金星"], nanStars: ["水星"],
      },
      stars: {
        太阳: { branchPalace: "酉", derivedHouse: "命宫", lifePalaceName: "命宫", brightness: "明", retrograde: false },
        罗睺: { branchPalace: luoInMing ? "酉" : "子", derivedHouse: luoInMing ? "命宫" : "财帛", lifePalaceName: luoInMing ? "命宫" : "财帛", brightness: "暗", retrograde: false },
        计都: { branchPalace: "午", derivedHouse: "疾厄", lifePalaceName: "疾厄", brightness: "暗", retrograde: false },
        月孛: { branchPalace: "卯", derivedHouse: "丑", lifePalaceName: "丑", brightness: "暗", retrograde: false },
      },
    }) as unknown as AstroChart;

  it("四余不侵：罗睺入命宫→不触发；不入→触发（negate 双向）", () => {
    expect(detectGuolaoPatterns(mkChart(true)).some((d) => d.pattern.name === "四余不侵")).toBe(false);
    expect(detectGuolaoPatterns(mkChart(false)).some((d) => d.pattern.name === "四余不侵")).toBe(true);
  });

  it("四余不侵触发时 matchedConditions 为取反语义文案", () => {
    const det = detectGuolaoPatterns(mkChart(false)).find((d) => d.pattern.name === "四余不侵")!;
    expect(det.matchedConditions[0]).toContain("不在命宫(取反)");
    // 贵格 0.88 + 命度主（太阳）明加成 0.05 = 0.93，scoreModifier 12+3=15
    expect(det.confidence).toBeCloseTo(0.93, 5);
    expect(det.scoreModifier).toBe(15);
  });

  it("分档表：贵12/富10/寿8/贱-10/凶-12 + 命度主明贵富加成", () => {
    const det = detectGuolaoPatterns(mkChart(false));
    const byName = new Map(det.map((d) => [d.pattern.name, d]));
    // 命度主（太阳）明 → 贵格 +3 且 conf 0.93
    expect(byName.get("四余不侵")!.scoreModifier).toBe(15);
    // 恩星守命（木星未入盘）不触发
    expect(byName.get("恩星守命")).toBeUndefined();
  });

  it("真盘 1990-05-15：命中 5 格局（B408 紫气起点重锚后传导重锚）", () => {
    const chart = generateAstroChart("1990-05-15 10:30:00", 116.4, 39.9, {} as never, "Asia/Shanghai", "男");
    const names = detectGuolaoPatterns(chart).map((d) => d.pattern.name).sort();
    // B405 后锁 8 格局建立在旧紫气起点 230.45（紫气@本盘≈毕宿区，触发紫气东来/
    // 印星护身/天乙临命）上；B408 紫气起点文献内标定重锚 183.75（双案「气在斗」
    // 约束窗中点，见 siyu_algorithm_engine.ts provenance）后，紫气@本盘平移至
    // 昴宿区（≈60.4°），紫气东来/印星护身/天乙临命不再触发——真值传导非回归
    //（外部锚：b408 白布政双案气在斗命中 + b337 三锚平移自洽）。
    expect(names).toEqual([
      "命主星长寿格", "命度主得地", "囚星守身",
      "四余不侵", "难星入限",
    ]);
  });
});
