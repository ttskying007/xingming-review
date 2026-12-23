/**
 * B313 — 七政四余合盘引擎对拍测试（qizheng_hepan.ts）
 *
 * 权威校勘（B313）：
 * 1. ★跨宫语义缺陷（实锤修复）：旧实现取星曜 derivedHouse（processor_natal
 *    相对【本人】命宫推算的事项宫名，见 processor_natal.ts L511-514）直接冒充
 *    「入对方宫位」——甲方太阳落甲方自己夫妻宫即被误标「甲方太阳入乙方夫妻宫」，
 *    与乙方夫妻宫实际地支完全无关。正确语义：甲星地支宫 == 乙方
 *    palaces[宫名].branchPalace（processor_natal L497-501 落盘的真实宫界）。
 *    实证：甲太阳 165°（午宫），乙夫妻宫在戌（290-320°），旧代码仍输出
 *    「甲方太阳入乙方夫妻」。
 * 2. ★basis 三条伪引（红线1/2 违规）：语料库逐条检索——
 *    ①「果老星宗论婚配：两造七政四余…」zhangguo_xingzong.txt 无此明文；
 *    ②「星学大成合婚法：命度主与身度主相生者为上婚…」xingxue_dacheng.txt 无此明文；
 *    ③「七政四余天步真原论相位：金木拱照主情投意合」——qz_tianbu_zhenyuan.txt
 *    提要明言「其法専推日月交食」，系交食推步专著，与合婚相位无关。
 *    修复：换锚语料内可考原文（果老「恶居妻位」诀 / 星学大成度主论 L637），
 *    相位合参法诚实标注 developer_note 自建方法论。
 * 3. 评分方向矛盾：金/太阴/木星加成旧实现对凶相位条目也加分（刑相「需磨合」
 *    仍 +3/+4），修复为仅吉相位生效。
 *
 * 相位容差（合8°/拱6°/冲6°/刑5°）、权重系数、维度基线（60/55/55）为
 * developer_note 自建参数，测试锁定方向与结构，不锁死具体分值。
 */
import { describe, it, expect } from "vitest";
import { calculateQizhengHepan } from "../../src/engine/qizheng/qizheng_hepan.ts";
import type { AstroChart } from "../../src/engine/types.ts";

/** 黄经分段：戌=0-30°, 酉=30-60°, …（processor_natal mapBranchesOrder 同构） */
const BRANCH_ORDER = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];
const ZODIAC = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const HOUSE_ORDER = ["命宫", "财帛", "兄弟", "田宅", "男女", "奴仆", "夫妻", "疾厄", "迁移", "官禄", "福德", "相貌"];

function mkChart(mingBranch: string, stars: Record<string, number>, withPalaces = true): AstroChart {
  const starObj: Record<string, any> = {};
  for (const [name, lon] of Object.entries(stars)) {
    const branch = ZODIAC[Math.floor(lon / 30) % 12];
    starObj[name] = {
      name, longitude: lon, speed: 1, isRetrograde: false,
      palaceIndex: Math.floor(lon / 30) % 12,
      palaceName: branch, branchPalace: branch, brightness: "明",
    };
  }
  const palaces: Record<string, any> = {};
  const mi = ZODIAC.indexOf(mingBranch);
  for (let i = 0; i < 12; i++) {
    const branch = ZODIAC[(mi - i + 12) % 12];
    const fi = BRANCH_ORDER.indexOf(branch);
    palaces[HOUSE_ORDER[i]] = {
      name: HOUSE_ORDER[i], index: i,
      startLongitude: fi * 30, endLongitude: fi * 30 + 30,
      rulerStar: "", branchPalace: branch,
    };
  }
  return {
    stars: starObj,
    palaces: withPalaces ? palaces : undefined,
    mingDuRuler: "木星",
    mingGongRuler: "木星",
    shenDuRuler: "太阴",
  } as unknown as AstroChart;
}

describe("B313 跨宫语义修复（旧缺陷：derivedHouse 冒充对方宫位）", () => {
  it("甲星落乙方夫妻宫实际地支 → 正确判定入宫", () => {
    // B 命宫在子 → B 夫妻宫 = 亥前的第6位 = 未? 直接读 branchPalace 断言
    const a = mkChart("子", { "金星": 305 }); // 305° = 摩羯段 = 子宫? floor(305/30)=10 → ZODIAC[10]="子"
    const b = mkChart("辰", {}); // B 夫妻宫地支=戌
    const bFuQiBranch = (b.palaces as any)["夫妻"].branchPalace as string;
    expect(bFuQiBranch).toBe("戌");
    // 甲方金星置于戌段（290-320°）
    const a2 = mkChart("子", { "金星": 305 });
    const r = calculateQizhengHepan(a2, b);
    expect(r.crossHouse.some(x => x.includes("甲方金星入乙方夫妻宫"))).toBe(true);
  });

  it("回归：甲星在甲方自己夫妻宫但不在乙方夫妻宫地支 → 不再误判（旧实现输出伪条目）", () => {
    // A 命宫在子 → A 夫妻宫=午；A 太阳 165°（午段）→ derivedHouse（若存在）=夫妻
    const a = mkChart("子", { "太阳": 165 });
    (a.stars["太阳"] as any).derivedHouse = "夫妻"; // 模拟 processor_natal 产物
    const b = mkChart("辰", {}); // B 夫妻宫=戌(290-320°)，太阳165°不在其中
    const r = calculateQizhengHepan(a, b);
    expect(r.crossHouse.filter(x => x.includes("太阳") && x.includes("乙方夫妻宫"))).toHaveLength(0);
  });

  it("双向互落：换位视角按对方宫界判定", () => {
    const a = mkChart("子", {}); // A 夫妻宫=午
    const b = mkChart("辰", { "木星": 195 }); // 木星195° → 地支午（测试映射约定）→ 入甲方夫妻宫
    // 以 b 为甲方、a 为乙方 → 甲木星入乙夫妻宫（乙=A，夫妻宫=午）
    const r = calculateQizhengHepan(b as unknown as AstroChart, a);
    expect(r.crossHouse.some(x => x.includes("甲方木星入乙方夫妻宫"))).toBe(true);
  });

  it("乙方无 palaces（缺宫界）→ 安全跳过不误判", () => {
    const a = mkChart("子", { "太阳": 165 });
    const b = mkChart("辰", {}, false);
    const r = calculateQizhengHepan(a, b);
    expect(r.crossHouse).toHaveLength(0);
  });
});

describe("B313 basis 出处校勘（伪引清除）", () => {
  it("不再包含三条伪引原文", () => {
    const r = calculateQizhengHepan(mkChart("子", {}), mkChart("辰", {}));
    const all = r.basis.join("|");
    expect(all).not.toContain("两造七政四余");
    expect(all).not.toContain("相生者为上婚");
    expect(all).not.toContain("金木拱照主情投意合");
    expect(all).not.toContain("七政四余天步真原"); // 伪书名（语料本为交食专著）
  });

  it("含语料可考锚点与 developer_note 诚实标注", () => {
    const r = calculateQizhengHepan(mkChart("子", {}), mkChart("辰", {}));
    const all = r.basis.join("|");
    expect(all).toContain("恶居妻位"); // 果老星宗原文锚点
    expect(all).toContain("developer_note"); // 相位法诚实标注
  });
});

describe("B313 相位判定与评分方向", () => {
  it("同名行星四大相位：0°合/120°拱/180°冲/90°刑", () => {
    const mk = (lon: number) => mkChart("子", { "太阳": lon });
    const base = mkChart("辰", {});
    // 太阳对太阳：甲 100° vs 乙 100° → 合
    let r = calculateQizhengHepan(mk(100), mkChart("辰", { "太阳": 100 }));
    expect(r.stats.he).toBeGreaterThanOrEqual(1);
    // 拱：差 120°
    r = calculateQizhengHepan(mk(100), mkChart("辰", { "太阳": 220 }));
    expect(r.stats.gong).toBeGreaterThanOrEqual(1);
    // 冲：差 180°
    r = calculateQizhengHepan(mk(100), mkChart("辰", { "太阳": 280 }));
    expect(r.stats.chong).toBeGreaterThanOrEqual(1);
    // 刑：差 90°
    r = calculateQizhengHepan(mk(100), mkChart("辰", { "太阳": 190 }));
    expect(r.stats.xing).toBeGreaterThanOrEqual(1);
  });

  it("黄经差跨 0°/360° 环绕正确（350° vs 10° = 合 20°外无相位）", () => {
    const a = mkChart("子", { "太阴": 350 });
    const b = mkChart("辰", { "太阴": 10 }); // 差 20°，超出合相容差 8°
    const r = calculateQizhengHepan(a, b);
    expect(r.stats.he).toBe(0);
  });

  it("凶相位不再给金/木加成（评分方向矛盾修复）", () => {
    // 甲方太阳 vs 乙方金星：180° 冲（凶）——含金星条目不应产生正向加成
    const a = mkChart("子", { "太阳": 100 });
    const b = mkChart("辰", { "金星": 280 });
    const r = calculateQizhengHepan(a, b);
    const jinXingAspect = r.aspects.find(x => x.includes("甲方太阳") && x.includes("乙方金星"));
    expect(jinXingAspect).toBeDefined();
    expect(jinXingAspect).toContain("冲");
    // 内部结构验证：goodAspects 过滤逻辑通过分数间接锁定——构造等盘但吉相位，吸引分应更高
    const aG = mkChart("子", { "太阳": 100 });
    const bG = mkChart("辰", { "金星": 100 }); // 合相（吉）
    const rG = calculateQizhengHepan(aG, bG);
    expect(rG.dimensions.attraction).toBeGreaterThan(r.dimensions.attraction);
  });

  it("评分与维度分均在 [0,100] 且确定性输出", () => {
    const a = mkChart("子", { "太阳": 100, "金星": 220, "木星": 40 });
    const b = mkChart("辰", { "太阴": 105, "火星": 90, "土星": 300 });
    const r = calculateQizhengHepan(a, b);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    for (const d of Object.values(r.dimensions)) {
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(100);
    }
    const r2 = calculateQizhengHepan(a, b);
    expect(r2).toEqual(r);
  });
});

describe("B313 命度主/命宫主五行生克（星学大成度主论）", () => {
  it("命度主相生（甲木星生乙火星? 木生火）→ 相生路径", () => {
    const a = { ...mkChart("子", {}), mingDuRuler: "木星" } as AstroChart;
    const b = { ...mkChart("辰", {}), mingDuRuler: "火星" } as AstroChart; // 木生火
    const r = calculateQizhengHepan(a, b);
    expect(r.mingDuRelation).toContain("相生");
    expect(r.mingDuRelation).toContain("木星");
  });

  it("命度主相克（水克火）→ 相克路径", () => {
    const a = { ...mkChart("子", {}), mingDuRuler: "水星" } as AstroChart;
    const b = { ...mkChart("辰", {}), mingDuRuler: "火星" } as AstroChart; // 水克火
    const r = calculateQizhengHepan(a, b);
    expect(r.mingDuRelation).toContain("相克");
  });

  it("命度主同属 → 比和", () => {
    const a = { ...mkChart("子", {}), mingDuRuler: "木星" } as AstroChart;
    const b = { ...mkChart("辰", {}), mingDuRuler: "紫气" } as AstroChart; // 紫气属木
    const r = calculateQizhengHepan(a, b);
    expect(r.mingDuRelation).toContain("比和");
  });

  it("缺命度主信息 → 降级文案不抛错", () => {
    const a = { ...mkChart("子", {}), mingDuRuler: undefined } as unknown as AstroChart;
    const r = calculateQizhengHepan(a, mkChart("辰", {}));
    expect(r.mingDuRelation).toContain("无命度主信息");
  });
});
