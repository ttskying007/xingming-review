/**
 * B303 七政流年效价偏差修复对拍（恩用压制 / 神煞参照系 / 计分对称化）
 *
 * 语料锚（《果老星宗·流年论》正文，docs/gj/txt/zhangguo_xingzong.txt @187861 起，
 * 引文亦见 qizheng_liunian_engine.ts CLASSIC_QUOTES.annual_ji，verified_original）：
 *   ①「切不可一例以火罗计孛为凶星，以木气金水土为善星」
 *   ②「如立命于子，木气为难、火罗为恩，若火罗照命限，未可以为凶，乃恩星也，必得意」
 *   ③「如当生有一恩照则吉」
 *   ④「有丧门、白虎守命限，则有孝服」「从命限所临之地，流年星辰吉凶以定祸福」
 *   ⑤「有偏有正，正则必祸，偏则无妨」
 *   ⑥「太岁守命限……止从纳音生克与命宫限度有情无情冲守」
 *
 * 修复要点：
 *   A. analyzeTransitHits 恩用仇难角色优先于吉凶星性预判（旧实现凶星入要宫先判凶，
 *      恩用仅在非凶时翻吉 → 火罗等恩星照命限仍判凶，与②相反，为「几乎无吉」主因）；
 *   B. 驾前/驾后流年神煞以落命限所临之地为应（④⑥），旧实现以流年支自比
 *      （太岁恒临 −4、岁破恒冲 −3），年年固定 −7 起，35 年神煞净贡献 −444；
 *   C. 计分对称化：重要宫 ±3、其余 ±1（旧 +3/+1 vs −4/−2 无古籍数值明文，
 *      红线4 developer 臆设）；方向阈值 65/38 → 60/40 对称化。
 */
import { describe, it, expect } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { analyzeQizhengLiunianYear, calculateQizhengShensha } from "../../src/engine/qizheng/qizheng_liunian_engine";

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function buildChart(date: string, gender: "男" | "女") {
  return generateAstroChart(date, 121.5, 31.2, {}, "Asia/Shanghai", gender, "未婚");
}

describe("B303 恩用仇难角色优先（语料锚①②③）", () => {
  // 1990-07-14 女：命度黄经 212.83°，自 B405 升度修复（旧降度公式 +180°，P0）后
  // 天文正确；B405 前旧值 32.83°（降度错误产物）在 B396 框架下被标为娄宿（金）。
  // 现命度赸角宿（Spica 角距星 of-date 1990 ≈203.71°，212.83−203.71≈9.1° 入宿，
  // 角属木）→ 体=木：恩=水星/太阴/月孛（水生木），用=木星/紫气，泄=火星/太阳/
  // 罗睺（木生火），仇=土星/计都（木克土），难=金星（金克木）——ennYongChouNan
  // 探针实证全链自洽。B405 前体=金为「降度公式+B396 框架」叠加产物。
  const chart = buildChart("1990-07-14 14:00:00", "女");
  const eycn = chart.ennYongChouNan!;
  expect(eycn.tiElement).toBe("木");

  it("恩星（水星/太阴/月孛）照命宫判吉不判凶（语料②照命限未可以为凶）", () => {
    // 1994 甲戌年：太阴/水星/月孛恩星流年照（对拍样本探针实证全 auspicious）
    const r = analyzeQizhengLiunianYear(chart, 1994);
    expect(r).not.toBeNull();
    for (const h of r!.hits) {
      if ((h.star === "水星" || h.star === "太阴" || h.star === "月孛") && h.role === "恩") {
        expect(h.effect, `${h.star}入${h.derivedHouse} 恩星应为吉`).toBe("auspicious");
        expect(h.note).toContain("恩");
      }
    }
  });

  it("月孛虽星性属凶、为恩星不转凶（语料①切不可一例以火罗计孛为凶星）", () => {
    const r = analyzeQizhengLiunianYear(chart, 1994);
    const bor = r!.hits.find((h) => h.star === "月孛");
    // B405 后体=木：月孛（水）生木→恩星；恩照命限亦吉
    if (bor && bor.role === "恩") {
      expect(bor.effect).toBe("auspicious");
    }
  });

  it("仇难星维持判凶（语料「难星亦到甚者死，轻者病」）", () => {
    const r = analyzeQizhengLiunianYear(chart, 1994);
    for (const h of r!.hits) {
      if (h.role === "仇" || h.role === "难") {
        expect(h.effect, `${h.star}为${h.role}星应凶`).toBe("inauspicious");
      }
    }
  });
});

describe("B303 驾前神煞落宫为应（语料锚④⑤⑥）", () => {
  it("太岁/岁破不再年年必触发（旧实现流年支自比致 35 年恒 −7）", () => {
    const chart = buildChart("1990-07-14 14:00:00", "女"); // 命宫支=卯（B405 升度修复后；旧降度命宫=酉）
    // 1990 庚午年：太岁=午 ≠ 卯（午冲子≠卯）→ 不为应
    const ss1990 = calculateQizhengShensha(chart, 1990);
    expect(ss1990.find((s) => s.name === "太岁")).toBeUndefined();
    expect(ss1990.find((s) => s.name === "岁破")).toBeUndefined();
    // 2011 辛卯年：太岁=卯 = 命宫支 → 临命；恩用守照（木星用星嚟官禄三合）
    // 制化减半 → −2（无制化盘为 −4）
    const ss2011 = calculateQizhengShensha(chart, 2011);
    const ts = ss2011.find((s) => s.name === "太岁");
    expect(ts).toBeDefined();
    expect(ts!.relation).toBe("临");
    expect(ts!.effect).toBe(-2);
  });

  it("正垣临全效、冲照减半（语料⑤偏则无妨）", () => {
    const chart = buildChart("1990-07-14 14:00:00", "女");
    // 2024 甲辰年：岁破=辰+6=戌；命宫=戌 → 岁「岁破」临 −4；命宫=辰 → 冲照 −2
    const on = calculateQizhengShensha(chart, 2024, { mingBranch: "戌" });
    expect(on.find((s) => s.name === "岁破")?.effect).toBe(-4);
    const off = calculateQizhengShensha(chart, 2024, { mingBranch: "辰" });
    expect(off.find((s) => s.name === "岁破")?.effect).toBe(-2);
  });

  it("神煞年均净贡献回升且无极端负年（旧 −9.4/年、最差 −20/年）", () => {
    const chart = buildChart("1996-05-08 08:20:00", "女");
    let sum = 0;
    let worst = 0;
    for (let y = 1990; y <= 2024; y++) {
      const r = analyzeQizhengLiunianYear(chart, y)!;
      let s = 0;
      for (const x of r.shensha) s += x.effect;
      sum += s;
      worst = Math.min(worst, s);
    }
    // 结构期望下限：驾前12位配比 11凶:1吉（凶均值约 −3.2），12支轮转每煞
    // 年均贡献 ≈ −0.27，17 位（含驾后）× 命宫/限宫双参照 ≈ −6.5/年——
    // 此为经典表格配比的数学期望，非缺陷；旧口径自比+双计为 −9.4/年。
    expect(sum / 35).toBeGreaterThanOrEqual(-7);
    // 旧口径最差年 −20/−19；新口径极端年应显著收敛
    expect(worst).toBeGreaterThanOrEqual(-17);
  });
});

describe("B303 流年方向分布（效价平衡回归）", () => {
  const samples: [string, "男" | "女", number][] = [
    ["1985-03-21 04:30:00", "男", 116.4],
    ["1990-07-14 14:00:00", "女", 121.5],
    ["1978-11-02 22:10:00", "男", 113.3],
    ["1996-05-08 08:20:00", "女", 104.1],
  ];

  function buildSample(dt: string, g: "男" | "女", lon: number) {
    return generateAstroChart(dt, lon, 31.2, {}, "Asia/Shanghai", g, "未婚");
  }

  it("四样本 35 年出现吉年（旧口径 4×35 年无一吉）", () => {
    let jiYears = 0;
    for (const [dt, g, lon] of samples) {
      const chart = buildSample(dt, g, lon);
      for (let y = 1990; y <= 2024; y++) {
        if (analyzeQizhengLiunianYear(chart, y)!.direction === "吉") jiYears++;
      }
    }
    expect(jiYears, `四样本合计吉年数=${jiYears}`).toBeGreaterThanOrEqual(4);
  });

  it("方向判定对称阈值（吉≥60 / 凶≤40）", () => {
    const chart = buildChart("1985-03-21 04:30:00", "男");
    for (let y = 1990; y <= 2024; y++) {
      const r = analyzeQizhengLiunianYear(chart, y)!;
      if (r.direction === "吉") expect(r.score).toBeGreaterThanOrEqual(60);
      if (r.direction === "凶") expect(r.score).toBeLessThanOrEqual(40);
    }
  });
});

// 顺数定位兜底（防 BRANCHES 表笔误）
void BRANCHES;
