/**
 * B312 — 紫微夹照权重分析对拍测试（ziwei_jiazhao.ts 首次专属测试覆盖）
 *
 * 权威基准：《紫微斗数全书》命垣总纲段
 * （docs/gj/txt/ziwei_doushu_quanshu.txt L7101-7102）：
 *   「凡命有合照之星，有正照之星，有拱照夹照之星。然正照不如拱照，
 *    合照不如夹。正照偏照之为祸福难，合照夹照之为祸福易。
 *    何谓正照？对宫是也。何谓合照？三合是也。何谓拱照？四正是也。
 *    何谓夹？前后是也。
 *    然夹宫虽恶，而本宫见吉星正坐，则亦可以福言。
 *    夹星虽善，而本宫见恶曜畢临，则可以凶论。」
 *
 * B312 修复：
 * 1. 本宫坐星翻转规则（此前完全缺失）：双煞夹+本宫吉坐→夹凶力减半；
 *    双吉夹+本宫恶坐→夹吉力减半；空宫/单吉单凶夹不翻转。
 * 2. 出处校勘：旧注释「深谷秘诀：夹照重于三方」全语料库零命中（出处不实），
 *    换锚《全书》命垣总纲原文。
 * 3. summary 叠字「命宫宫」修复。
 *
 * 1.2 夹照权重系数、±分值（辅吉+6/煞-8/化忌-10/亮度换算 0.3）为
 * developer_note 定性近似（古籍无数值明文），测试只锁定方向与结构不锁死分值。
 */
import { describe, it, expect } from "vitest";
import {
  analyzeJiazhao,
  analyzeAllJiazhao,
  analyzeKeyJiazhao,
  getJiazhaoSummary,
  getJiazhaoPatternModifiers,
} from "../../src/engine/ziwei/ziwei_jiazhao.ts";
import type { ZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

const PALACE_NAMES_12 = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
const DIZHI = "子丑寅卯辰巳午未申酉戌亥";

function mkPalace(index: number, overrides: Partial<{ main: string[]; aux: string[]; sha: string[]; sihua: string[] }> = {}): any {
  return {
    index,
    name: PALACE_NAMES_12[index],
    dizhi: DIZHI[index],
    mainStars: overrides.main ?? [],
    auxStars: overrides.aux ?? [],
    shaStars: overrides.sha ?? [],
    miscStars: [],
    sihua: overrides.sihua ?? [],
    brightness: "平",
  };
}

function mkChart(): ZiweiChart {
  return {
    mingGong: 0,
    shenGong: 0,
    wuxingJu: 5,
    nayin: "",
    mingGanzhi: "",
    palaces: Array.from({ length: 12 }, (_, i) => mkPalace(i)),
    sihua: { lu: "", quan: "", ke: "", ji: "" },
    daxian: [],
    score: 0,
    mingzhuStar: "",
    shenzhuStar: "",
  } as unknown as ZiweiChart;
}

describe("B312 夹照结构对拍（《全书》：何谓夹？前后是也）", () => {
  it("夹照取前后邻宫（子宫的夹为亥、丑两宫）", () => {
    const chart = mkChart();
    chart.palaces[1].auxStars = ["左辅", "右弼"]; // 丑=兄弟宫（顺行前）
    chart.palaces[11].auxStars = ["天魁", "天钺"]; // 亥=父母宫（逆行后）
    const r = analyzeJiazhao(chart, 0);
    expect(r.frontPalace.index).toBe(1);
    expect(r.backPalace.index).toBe(11);
    expect(r.frontPalace.name).toBe("兄弟");
    expect(r.backPalace.name).toBe("父母");
    // 参与夹照的星曜应来自前后两宫
    expect(r.jiazhaoEffect.stars).toContain("左辅");
    expect(r.jiazhaoEffect.stars).toContain("天钺");
    // 空宫无本宫主星，双吉夹不触发翻转
    expect(r.jiazhaoEffect.auspicious).toBe(true);
    expect(r.jiazhaoEffect.analysis).toContain("双吉夹照");
  });

  it("十二宫全量分析：索引环形无越界，前后宫关系恒正确", () => {
    const chart = mkChart();
    const all = analyzeAllJiazhao(chart);
    expect(all).toHaveLength(12);
    for (let i = 0; i < 12; i++) {
      expect(all[i].palaceIndex).toBe(i);
      expect(all[i].frontPalace.index).toBe((i + 1) % 12);
      expect(all[i].backPalace.index).toBe((i + 11) % 12);
    }
  });

  it("关键宫位分析与摘要不抛错且含命宫", () => {
    const chart = mkChart();
    const keys = analyzeKeyJiazhao(chart);
    expect(keys.length).toBeGreaterThanOrEqual(1);
    expect(keys.map((k) => k.palace)).toContain("命宫");
    const summary = getJiazhaoSummary(chart);
    expect(summary).toContain("夹照权重分析");
    expect(summary).toContain("命宫");
  });

  it("summary 不再出现叠字「命宫宫」（B312 修复）", () => {
    const chart = mkChart();
    const r = analyzeJiazhao(chart, 0);
    expect(r.summary).not.toContain("命宫宫");
    expect(r.summary).toContain("命宫夹照分析");
  });

  it("双煞夹照：无本宫星坐时判凶（前后受敌）", () => {
    const chart = mkChart();
    chart.palaces[1].shaStars = ["擎羊", "陀罗"];
    chart.palaces[11].shaStars = ["火星", "铃星"];
    const r = analyzeJiazhao(chart, 0);
    expect(r.jiazhaoEffect.score).toBeLessThan(0);
    expect(r.jiazhaoEffect.auspicious).toBe(false);
    expect(r.jiazhaoEffect.analysis).toContain("双煞夹照");
    expect(r.jiazhaoEffect.analysis).toContain("前后受敌");
  });
});

describe("B312 本宫坐星翻转规则（《全书》明文，B312 前完全缺失）", () => {
  it("夹宫虽恶，本宫吉星正坐 → 可以福言：夹凶力减半", () => {
    // 无翻转基线：紫微子宫=平亮度(40→0分)，双煞夹 raw = (2×-8)×2×1.2 = -38
    const noFlip = mkChart();
    noFlip.palaces[1].shaStars = ["擎羊", "陀罗"];
    noFlip.palaces[11].shaStars = ["火星", "铃星"];
    const base = analyzeJiazhao(noFlip, 0).jiazhaoEffect.score;

    // 同盘加紫微正坐 → 翻转减半
    const flipped = mkChart();
    flipped.palaces[1].shaStars = ["擎羊", "陀罗"];
    flipped.palaces[11].shaStars = ["火星", "铃星"];
    flipped.palaces[0].mainStars = ["紫微"];
    const r = analyzeJiazhao(flipped, 0);
    expect(r.jiazhaoEffect.score).toBe(Math.round(base / 2));
    expect(r.jiazhaoEffect.analysis).toContain("夹宫虽恶");
    expect(r.jiazhaoEffect.analysis).toContain("本宫吉星正坐");
    expect(r.jiazhaoEffect.analysis).toContain("可以福言");
  });

  it("夹星虽善，本宫恶曜临 → 可以凶论：夹吉力减半", () => {
    // 无翻转基线：双吉夹 raw = (2×6)×2×1.2 = 29
    const noFlip = mkChart();
    noFlip.palaces[1].auxStars = ["左辅", "右弼"];
    noFlip.palaces[11].auxStars = ["左辅", "右弼"];
    const base = analyzeJiazhao(noFlip, 0).jiazhaoEffect.score;
    expect(base).toBeGreaterThan(0);

    // 同盘本宫太阳（子=陷）+双煞+化忌 → ownInf 恶坐（<0）触发翻转
    const flipped = mkChart();
    flipped.palaces[1].auxStars = ["左辅", "右弼"];
    flipped.palaces[11].auxStars = ["左辅", "右弼"];
    flipped.palaces[0].mainStars = ["太阳"]; // 子宫陷 10 分 → (10-40)×0.3 = -9
    flipped.palaces[0].shaStars = ["擎羊", "地劫"]; // -16
    flipped.palaces[0].sihua = ["化忌"]; // -10 → own = -35
    const r = analyzeJiazhao(flipped, 0);
    // raw 减半后再 round 与 base/2 round 可能差 1（28.8*0.5=14.4→14 vs 29/2→15）
    expect(Math.abs(r.jiazhaoEffect.score - base / 2)).toBeLessThanOrEqual(1);
    expect(r.jiazhaoEffect.score).toBeLessThan(base);
    expect(r.jiazhaoEffect.analysis).toContain("本宫恶曜");
    expect(r.jiazhaoEffect.analysis).toContain("可以凶论");
  });

  it("空宫不触发任一翻转（中性本宫）", () => {
    const chart = mkChart();
    chart.palaces[1].shaStars = ["擎羊", "陀罗"];
    chart.palaces[11].shaStars = ["火星", "铃星"];
    const rSha = analyzeJiazhao(chart, 0);
    expect(rSha.jiazhaoEffect.analysis).toContain("前后受敌"); // 无翻转注语

    const chart2 = mkChart();
    chart2.palaces[1].auxStars = ["左辅", "右弼"];
    chart2.palaces[11].auxStars = ["左辅", "右弼"];
    const rJi = analyzeJiazhao(chart2, 0);
    expect(rJi.jiazhaoEffect.analysis).toContain("辅弼有力"); // 无翻转注语
  });

  it("单吉单凶夹不翻转（语料为双夹同性极端情形）", () => {
    const chart = mkChart();
    chart.palaces[1].shaStars = ["擎羊", "陀罗"]; // 丑凶
    chart.palaces[11].auxStars = ["左辅", "右弼"]; // 亥吉
    const r = analyzeJiazhao(chart, 0);
    expect(r.jiazhaoEffect.analysis).not.toContain("可以福言");
    expect(r.jiazhaoEffect.analysis).not.toContain("可以凶论");
  });
});

describe("B312 出处校勘与结构回归", () => {
  it("三方四正影响力排除本宫且取四正（本宫+三合+对宫）", () => {
    const chart = mkChart();
    // 只在对宫(迁移=午)放吉星，三方四正应捕获，夹照不应捕获
    chart.palaces[6].auxStars = ["禄存"];
    const r = analyzeJiazhao(chart, 0);
    expect(r.sanfangEffect.stars).toContain("禄存");
    expect(r.jiazhaoEffect.stars).not.toContain("禄存");
  });

  it("综合分值介于夹照与三方之间（0.55/0.45 加权）且 dominant 判定合理", () => {
    const chart = mkChart();
    chart.palaces[1].auxStars = ["左辅", "右弼"]; // 夹照吉
    chart.palaces[6].shaStars = ["擎羊", "陀罗", "火星"]; // 三方凶
    const r = analyzeJiazhao(chart, 0);
    const jz = r.jiazhaoEffect.score;
    const sf = r.sanfangEffect.score;
    const expected = Math.round(jz * 0.55 + sf * 0.45);
    expect(r.combinedScore).toBe(expected);
    // 夹吉三方凶 → 「夹照吉而三方凶，仍有吉力」路径（《全书》精神）
    expect(r.summary).toContain("仍有吉力");
  });

  it("格局修正器：夹吉三方凶给正向 delta，夹凶三方吉给负向 delta", () => {
    const chartA = mkChart();
    chartA.palaces[1].auxStars = ["左辅", "右弼"];
    chartA.palaces[11].auxStars = ["左辅", "右弼"];
    chartA.palaces[3].shaStars = ["擎羊", "陀罗"];
    chartA.palaces[4].shaStars = ["火星", "铃星"];
    chartA.palaces[6].shaStars = ["地空", "地劫"];
    const modsA = getJiazhaoPatternModifiers(chartA);
    const mingA = modsA.find((m) => m.palace === "命宫");
    if (mingA) expect(mingA.scoreDelta).toBeGreaterThan(0);

    const chartB = mkChart();
    chartB.palaces[1].shaStars = ["擎羊", "陀罗"];
    chartB.palaces[11].shaStars = ["火星", "铃星"];
    chartB.palaces[3].auxStars = ["左辅", "右弼"];
    chartB.palaces[4].auxStars = ["天魁", "天钺"];
    chartB.palaces[6].auxStars = ["禄存", "天马"];
    const modsB = getJiazhaoPatternModifiers(chartB);
    const mingB = modsB.find((m) => m.palace === "命宫");
    if (mingB) expect(mingB.scoreDelta).toBeLessThan(0);
  });

  it("分值边界钳制 [-100, 100] 与确定性（同盘两次分析一致）", () => {
    const chart = mkChart();
    // 极端煞星阵列
    for (const idx of [1, 11]) {
      chart.palaces[idx].shaStars = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];
      chart.palaces[idx].sihua = ["化忌"];
    }
    const r = analyzeJiazhao(chart, 0);
    expect(r.jiazhaoEffect.score).toBeGreaterThanOrEqual(-100);
    expect(r.jiazhaoEffect.score).toBeLessThanOrEqual(100);
    const r2 = analyzeJiazhao(chart, 0);
    expect(r2).toEqual(r);
  });
});
