/**
 * B345 rule_executor.ts（1206 行）执行层首审计对拍
 *
 * 背景：executeRule 是 processor.ts 主流程规则引擎核心（6 类条件分发 +
 * 果老卷一 14 判定 + 十二事项宫），被 5+ 引擎消费，此前零直接执行路径测试
 * （core_rules_guolao.test.ts 仅锁规则数据，rule_data 217 条规则库无执行测试）。
 *
 * 审计结论：静态通读无反转/门控类 bug；本测试以最小假盘锁定全部条件类型的
 * 执行语义（B338 先例：行为全对只补测试），并锁红线——伪规则
 * conditionSchema:"true" 不产生证据节点。
 */
import { describe, it, expect } from "vitest";
import { executeRule } from "../../src/engine/rule_executor";
import type { AstroChart, RuleDefinition, ZiweiChart } from "../../src/engine/types";

// ── 最小假盘工厂 ──
interface FakeStar { longitude: number; branchPalace: string; palaceName?: string; derivedHouse?: string; brightness?: string; isRetrograde?: boolean }
const star = (o: Partial<FakeStar> & { branchPalace: string }): FakeStar => ({
  longitude: 0, derivedHouse: "命宫", brightness: "明", isRetrograde: false, ...o,
});
function mkChart(o: {
  daytime?: boolean; ming?: string; shen?: string; asc?: number;
  stars?: Record<string, FakeStar>;
  palaces?: Record<string, { rulerStar?: string; branchPalace?: string; index?: number }>;
  solarTime?: string;
}): AstroChart {
  return {
    isDaytime: o.daytime ?? true,
    mingGongName: o.ming ?? "辰",
    shenGongName: o.shen ?? "辰",
    ascendantLongitude: o.asc ?? 0,
    solarTime: o.solarTime,
    stars: o.stars ?? {},
    palaces: o.palaces ?? {},
  } as unknown as AstroChart;
}
const rule = (conditionSchema: unknown, effect: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): RuleDefinition =>
  ({ ruleId: "TEST-1", conditionSchema, effectSchema: { scoreDelta: 10, confidenceBase: 0.5, ...effect }, canScore: true, ...extra }) as unknown as RuleDefinition;
const natal = (chart: AstroChart) => ({ chart, layer: "natal" as const });

// ═══ 1. 分发语义与红线锁 ═══
describe("B345 executeRule 分发语义", () => {
  it("红线锁：conditionSchema 缺失或 'true'（伪规则）→ null 不产生证据", () => {
    expect(executeRule(rule(undefined), natal(mkChart({})))).toBeNull();
    expect(executeRule(rule("true"), natal(mkChart({})))).toBeNull();
  });

  it("未注册条件类型（developer_note_placeholder）→ null", () => {
    expect(executeRule(rule({ type: "developer_note_placeholder" }), natal(mkChart({})))).toBeNull();
  });

  it("annual/monthly 触发条件在 natal 层不执行（层门控）", () => {
    expect(executeRule(rule({ type: "annual_trigger", star: "太阴" }), natal(mkChart({})))).toBeNull();
    expect(executeRule(rule({ type: "monthly_trigger", star: "太阴" }), natal(mkChart({})))).toBeNull();
  });
});

// ═══ 2. precision_guard ═══
describe("B345 precision_guard", () => {
  it("moonNearBoundary：太阴黄经距宫界 ≤1° 命中（89.5 → 29.5）", () => {
    const c = mkChart({ stars: { 太阴: star({ longitude: 89.5, branchPalace: "酉" }) } });
    const e = executeRule(rule({ type: "precision_guard", checks: ["moonNearBoundary"] }), natal(c))!;
    expect(e).not.toBeNull();
    expect(e!.computedFacts[0]).toContain("太阴居于交界敏感点");
  });
  it("moonNearBoundary：远离宫界不触发（太阴 105°）", () => {
    const c = mkChart({ stars: { 太阴: star({ longitude: 105, branchPalace: "酉" }) } });
    expect(executeRule(rule({ type: "precision_guard", checks: ["moonNearBoundary"] }), natal(c))).toBeNull();
  });
  it("lifeDegreeNearBoundary：上升点贴界命中", () => {
    const e = executeRule(rule({ type: "precision_guard", checks: ["lifeDegreeNearBoundary"] }), natal(mkChart({ asc: 29.9 })))!;
    expect(e!.computedFacts[0]).toContain("命宫上升点居于交界敏感点");
  });
  it("ephemerisFallback：缺 solarTime → 低精度降级警示；有 → 不触发", () => {
    const e = executeRule(rule({ type: "precision_guard", checks: ["ephemerisFallback"] }), natal(mkChart({})))!;
    expect(e!.computedFacts[0]).toContain("平太阳时降级");
    expect(executeRule(rule({ type: "precision_guard", checks: ["ephemerisFallback"] }), natal(mkChart({ solarTime: "12:00" })))).toBeNull();
  });
  it("置信度惩罚：confidenceBase 0.5 - penalty 0.3 = 0.2", () => {
    const c = mkChart({ stars: { 太阴: star({ longitude: 89.5, branchPalace: "酉" }) } });
    const e = executeRule(rule({ type: "precision_guard", checks: ["moonNearBoundary"] }, { confidenceBase: 0.5, confidencePenalty: 0.3 }), natal(c))!;
    expect(e!.confidence).toBeCloseTo(0.2, 5);
  });
});

// ═══ 3. star_state ═══
describe("B345 star_state", () => {
  const base = { type: "star_state", star: "木星", minBrightness: "明", inPalace: "命宫" };
  it("单星多条件全过 → 命中；一票否决（昼夜不符）→ null", () => {
    const c = mkChart({ stars: { 木星: star({ branchPalace: "辰", derivedHouse: "命宫" }) } });
    expect(executeRule(rule(base), natal(c))!.computedFacts[0]).toContain("木星落于[辰]宫");
    expect(executeRule(rule({ ...base, isDaytime: false }), natal(c))).toBeNull();
  });
  it("inRulerPalace：金星在辰（本垣）命中、在戌不中", () => {
    const rp = { type: "star_state", star: "金星", inRulerPalace: true };
    const inYuan = mkChart({ stars: { 金星: star({ branchPalace: "辰" }) } });
    const outYuan = mkChart({ stars: { 金星: star({ branchPalace: "戌" }) } });
    expect(executeRule(rule(rp), natal(inYuan))!.computedFacts[0]).toContain("金星");
    expect(executeRule(rule(rp), natal(outYuan))).toBeNull();
  });
  it("any_regulator：木星在寅 → 政曜入垣事实列出木星", () => {
    const c = mkChart({ stars: { 木星: star({ branchPalace: "寅" }) } });
    const e = executeRule(rule({ type: "star_state", star: "any_regulator" }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("入垣");
    expect(e!.computedFacts[0]).toContain("木星");
  });
  it("| 分割多曜：太阳(暗不合明亮条件)→火星作为首个匹配星输出", () => {
    const c = mkChart({ daytime: false, stars: { 太阳: star({ branchPalace: "午", brightness: "暗" }), 火星: star({ branchPalace: "卯" }) } });
    const e = executeRule(rule({ type: "star_state", star: "太阳|火星", minBrightness: "明" }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("火星");
  });
});

// ═══ 4. aspect_pattern ═══
describe("B345 aspect_pattern", () => {
  it("conjunction：两星同地支宫命中；命身同宫特例", () => {
    const c = mkChart({ stars: { 木星: star({ branchPalace: "寅" }), 火星: star({ branchPalace: "寅" }) } });
    expect(executeRule(rule({ type: "aspect_pattern", pattern: "conjunction", stars: ["木星", "火星"] }), natal(c))!.computedFacts[0]).toContain("同宫于 [寅]");
    const same = executeRule(rule({ type: "aspect_pattern", pattern: "conjunction", stars: ["命宫", "身宫"] }), natal(mkChart({ ming: "辰", shen: "辰" })))!;
    expect(same.computedFacts[0]).toContain("身命同入地支");
  });
  it("sandwich：太阳(卯)/水星(巳) 夹命宫(辰)", () => {
    const c = mkChart({ stars: { 太阳: star({ branchPalace: "卯" }), 水星: star({ branchPalace: "巳" }) } });
    const e = executeRule(rule({ type: "aspect_pattern", pattern: "sandwich", target: "命宫", stars: ["太阳", "水星"] }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("夹侍");
  });
  it("trine：三合 4-4-4 命中、非三合不中", () => {
    const c = mkChart({ stars: { 木星: star({ branchPalace: "寅" }), 火星: star({ branchPalace: "午" }), 金星: star({ branchPalace: "戌" }) } });
    expect(executeRule(rule({ type: "aspect_pattern", pattern: "trine", stars: ["木星", "火星", "金星"] }), natal(c))!.computedFacts[0]).toContain("三合对照");
    const bad = mkChart({ stars: { 木星: star({ branchPalace: "寅" }), 火星: star({ branchPalace: "午" }), 金星: star({ branchPalace: "酉" }) } });
    expect(executeRule(rule({ type: "aspect_pattern", pattern: "trine", stars: ["木星", "火星", "金星"] }), natal(bad))).toBeNull();
  });
  it("clash：子午对冲命中；conjunction_or_clash 同宫亦命中", () => {
    const c = mkChart({ stars: { 土星: star({ branchPalace: "子" }), 火星: star({ branchPalace: "午" }) } });
    expect(executeRule(rule({ type: "aspect_pattern", pattern: "clash", stars: ["土星", "火星"] }), natal(c))!.computedFacts[0]).toContain("对冲");
    const same = mkChart({ stars: { 土星: star({ branchPalace: "子" }), 火星: star({ branchPalace: "子" }) } });
    expect(executeRule(rule({ type: "aspect_pattern", pattern: "conjunction_or_clash", stars: ["土星", "火星"] }), natal(same))!).not.toBeNull();
  });
  it("eclipse_conjunction：太阳与罗睺黄经差 ≤6° 命中", () => {
    const c = mkChart({
      stars: {
        太阳: star({ longitude: 100, branchPalace: "巳" }), 太阴: star({ longitude: 200, branchPalace: "未" }),
        罗睺: star({ longitude: 105, branchPalace: "巳" }), 计都: star({ longitude: 285, branchPalace: "亥" }),
      },
    });
    const e = executeRule(rule({ type: "aspect_pattern", pattern: "eclipse_conjunction" }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("太阳遭遇蚀星侵凌");
  });
});

// ═══ 5. house_domain ═══
describe("B345 house_domain", () => {
  it("ruler_in_domain：财帛宫主星回本宫守护", () => {
    const c = mkChart({ palaces: { 财帛: { rulerStar: "金星" } }, stars: { 金星: star({ branchPalace: "酉", derivedHouse: "财帛" }) } });
    const e = executeRule(rule({ type: "house_domain", domain: "财帛", check: "ruler_in_domain" }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("回到本宫守护");
  });
  it("star_in_domain：特定星入事项宫", () => {
    const c = mkChart({ palaces: { 官禄: {} }, stars: { 木星: star({ branchPalace: "寅", derivedHouse: "官禄" }) } });
    const e = executeRule(rule({ type: "house_domain", domain: "官禄", check: "star_in_domain", star: "木星" }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("进入事项宫 [官禄]");
  });
  it("ruler_clashed：宫主落子、罗睺在对冲午宫 → 刑克命中", () => {
    const c = mkChart({
      palaces: { 田宅: { rulerStar: "土星" } },
      stars: { 土星: star({ branchPalace: "子" }), 罗睺: star({ branchPalace: "午" }) },
    });
    const e = executeRule(rule({ type: "house_domain", domain: "田宅", check: "ruler_clashed" }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("受到对冲 [午] 宫的凶曜 [罗睺]");
  });
});

// ═══ 6. 果老卷一判定（smoke 3 例） ═══
describe("B345 果老星宗卷一判定", () => {
  it("明暗判定：昼盘太阳明太阴暗余五星明 → delta=+10（6明2-1暗×2）", () => {
    const stars = Object.fromEntries(
      ["太阳", "木星", "火星", "土星", "金星", "水星"].map((s) => [s, star({ branchPalace: "卯", longitude: 30 })]),
    );
    stars["太阴"] = star({ branchPalace: "酉" });
    const c = mkChart({ daytime: true, stars: stars as Record<string, FakeStar> });
    const e = executeRule(rule({ type: "明暗判定" }, { scoreDelta: 2 }), natal(c))!;
    expect(e!.scoreDelta).toBe(10);
    expect(e!.computedFacts.some((f) => f === "太阴呈暗，力量减弱")).toBe(true);
  });
  it("升沉判定：星经度在上升点前半周（<180）为升", () => {
    const c = mkChart({ asc: 0, stars: { 木星: star({ branchPalace: "卯", longitude: 90 }) } as Record<string, FakeStar> });
    const e = executeRule(rule({ type: "升沉判定" }, { scoreDelta: 2 }), natal(c))!;
    expect(e!.computedFacts[0]).toContain("升于天顶方向");
  });
  it("顺逆判定：日月不计，五星顺行 → delta=+10", () => {
    const stars = Object.fromEntries(["木星", "火星", "土星", "金星", "水星"].map((s) => [s, star({ branchPalace: "卯" })]));
    const c = mkChart({ stars: stars as Record<string, FakeStar> });
    const e = executeRule(rule({ type: "顺逆判定" }, { scoreDelta: 2 }), natal(c))!;
    expect(e!.scoreDelta).toBe(10);
  });
});

// ═══ 7. 恩用仇难修正系数传导 ═══
describe("B345 恩用仇难修正传导", () => {
  it("natal 层恩星入命：scoreDelta 10 × 1.20 = 12", () => {
    const c = mkChart({
      ming: "寅",
      stars: { 木星: star({ branchPalace: "寅" }) } as Record<string, FakeStar>,
    });
    (c as unknown as { ennYongChouNan: unknown }).ennYongChouNan = {
      tiStar: "土星", tiElement: "土", enStars: ["木星"], yongStars: ["水星"], chouStars: ["金星"], nanStars: ["火星"],
    };
    const e = executeRule(rule({ type: "star_state", star: "木星" }), natal(c))!;
    expect(e!.scoreDelta).toBe(12);
  });
});
