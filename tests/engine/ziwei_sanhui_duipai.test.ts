/**
 * 紫微三方会照对拍测试（B230）
 *
 * 缺口：ziwei_yearly_strength layerDirectionScore 原只计四化入宫/冲宫，不计三合会照（±4 支）。
 * 语料锚（《全书》入命诀/女命骨髓赋，docs/gj/txt/ziwei_quanshu_gongjue_nandou.txt）：
 *   「紫微女命守夫宫，三方吉拱便为荣」「日月丑未命中逢，三方无化福难丰」
 *   「巨门子午二宫逢……更得三方科禄照，石中隐玉是丰隆」——三方四正化曜会照为紫微核心判据。
 * 实装口径（developer_note 内插非拟合）：禄权科会照 +0.04（入宫 0.08 之半）、忌会照 −0.05（轻于冲宫 −0.10）；
 * 凶向 direction=-1 语义不变：会照分随整体取反（吉化会照轻压凶事件、忌会照轻确认）。
 * 探针影响面（B230，案例A/B 全跨度）：窗口总量稳定（−2/−4），真值窗净正面（案例B 2024 结婚窗
 * 0.652→0.675、案例A 加薪窗多年 +0.03~0.04），凶向财损窗保持过线。
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { computeZiweiYearlyStrength } from "../../src/engine/ziwei/ziwei_yearly_strength.ts";
import { calcLiunianFlyingStar } from "../../src/engine/ziwei/ziwei_flying_star.ts";
import { calculateZiweiChart, type ZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

// 案例 A 权威盘（docs/真实命例事件清单.md：男 1984-12-10 10:00 甲子 丙子 戊寅 丁巳）
let chart: ZiweiChart;

beforeAll(() => {
  chart = calculateZiweiChart({
    lunarYear: 1984,
    lunarMonth: 10, // 冬月前：1984-12-10 落农历十月十八
    lunarDay: 18,
    hour: 5, // 巳时（10:00 → (10+1)%24/2 = 5）
    yearGan: "甲",
    yearZhi: "子",
    gender: "male",
  });
});

describe("B230 三方会照语料锚点", () => {
  it("《全书》三方吉拱/三方科禄照明文在语料库", () => {
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_gongjue_nandou.txt", "utf-8");
    expect(corpus).toContain("三方吉拱便为荣");
    expect(corpus).toContain("三方无化福难丰");
    const nvming = readFileSync("docs/gj/txt/ziwei_quanshu_nvming_ruge.txt", "utf-8");
    expect(nvming).toContain("更得三方科禄照");
  });
});

describe("B230 三方会照行为锁定", () => {
  it("甲年四化落宫锚（防 SIHUA_TABLE 漂移）", () => {
    const layer = calcLiunianFlyingStar(chart, "甲");
    expect(layer.palaceMap["化禄"].star).toBe("廉贞");
    expect(layer.palaceMap["化禄"].palace).toBe(11); // 交友
    expect(layer.palaceMap["化权"].star).toBe("破军");
    expect(layer.palaceMap["化权"].palace).toBe(7); // 父母
    expect(layer.palaceMap["化科"].star).toBe("武曲");
    expect(layer.palaceMap["化科"].palace).toBe(3); // 子女
    expect(layer.palaceMap["化忌"].star).toBe("太阳");
    expect(layer.palaceMap["化忌"].palace).toBe(4); // 夫妻
  });

  it("子女宫 2024（甲年）：禄权两化三方会照 + 科入宫，annual=0.63 精确锁定", () => {
    const s = computeZiweiYearlyStrength(chart, "子女", 2024, 1984, 1);
    // 会照分 = (禄+0.04 + 权+0.04 + 科入宫+0.08) × 0.8 → annual = 0.5 + 0.16×0.8 = 0.628 ≈ 0.63
    expect(s.annual).toBe(0.63);
    const annualPart = s.summary.split("；流年层：")[1] ?? "";
    expect(annualPart).toContain("廉贞化禄三方会照");
    expect(annualPart).toContain("破军化权三方会照");
    expect(annualPart).toContain("武曲化科入宫");
    expect(annualPart).not.toContain("化忌"); // 太阳忌@夫妻，与子女既不同宫也不三合也不对冲
  });

  it("大限层忌会照压制存在：癸干贪狼化忌三方会照事件宫", () => {
    const s = computeZiweiYearlyStrength(chart, "子女", 2024, 1984, 1);
    expect(s.summary).toContain("贪狼化忌三方会照");
    expect(s.dayun).toBe(0.49); // 会照禄(+0.04)与忌(−0.05)相抵后微负 × 0.8
  });

  it("凶向 direction=-1：会照分随整体取反（吉化会照轻压凶事件）", () => {
    // 子女宫(3)：甲年禄权两化会照 + 科入宫 = 吉化 +0.16；凶向取反 → annual = 0.5 − 0.16×0.8 ≈ 0.37 < 0.5
    const s = computeZiweiYearlyStrength(chart, "子女", 2024, 1984, -1);
    expect(s.annual).toBeLessThan(0.5);
    const annualPart = s.summary.split("；流年层：")[1] ?? "";
    expect(annualPart).toContain("廉贞化禄三方会照");
  });
});
