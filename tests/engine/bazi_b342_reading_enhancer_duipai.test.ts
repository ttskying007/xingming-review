/**
 * B342 八字断语增强引擎对拍测试（bazi_reading_enhancer.ts）
 *
 * 实锤勘误：getShishenMonthStrength 囚/死判定颠倒。权威口径《三命一览命书》
 * （docs/gj/txt/sanche_yilan_mingshu.txt）：
 *   L199「乘时者、旺。所生者、相。生我者、休。克我者、囚。我克者、死。」
 *   L203「金囚者，克我者囚也」「春土死者，我克者死也。春木旺，木克土则土死」
 * 以月令为主气：同我=旺；令生它=相；它生令=休；它克令=囚；令克它=死。
 * 原实现将「月令所克」判为囚、「克我者」漏到兜底判为死——二者恰好颠倒。
 * （注：唯一消费路径 C 段要求十神===月令本气时才输出，此时恒为旺，
 *   故修复不改变任何现有增强输出，属语义正确性修复。）
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring";
import {
  getShishenMonthStrength,
  enhanceReadingWithChartContext,
  generatePatternDetailedAnalysis,
  analyzeTenGodChain,
} from "../../src/engine/bazi/bazi_reading_enhancer";
import type { BaziReading } from "../../src/engine/bazi/bazi_readings";

const CORPUS = readFileSync(
  new URL("../../docs/gj/txt/sanche_yilan_mingshu.txt", import.meta.url),
  "utf8",
);

// 假盘：函数仅读取 day.gan 与 month.zhi（经 ZHI_CANG_GAN 本气）
const fakeChart = (dayGan: string, monthZhi: string) =>
  ({ day: { gan: dayGan }, month: { zhi: monthZhi } }) as never;

const mkReading = (conditions: string, reading: string): BaziReading => ({
  id: "b342", category: "personality", conditions, reading,
  source: "测试", sourceVerification: "developer_note",
});

describe("B342 语料直锚：《三命一览命书》旺相休囚死全定义", () => {
  it("总定义与双例直证", () => {
    expect(CORPUS).toContain("乘时者、旺。所生者、相。生我这、休。克我者、囚。我克者、死。此为旺、相、休、囚、死也");
    expect(CORPUS).toContain("金囚者，克我者囚也");
    expect(CORPUS).toContain("春土死者，我克者死也。春木旺，木克土则土死");
  });
});

describe("B342 囚/死勘误：getShishenMonthStrength 全关系真值表", () => {
  it("甲木日主寅月（月令木气）：五关系全表", () => {
    const chart = fakeChart("甲", "寅");
    expect(getShishenMonthStrength("比肩", chart)).toBe("旺"); // 同我
    expect(getShishenMonthStrength("伤官", chart)).toBe("相"); // 令生它（木生火）
    expect(getShishenMonthStrength("正印", chart)).toBe("休"); // 它生令（水生木）
    expect(getShishenMonthStrength("七杀", chart)).toBe("囚"); // 它克令（金克木=克我者）
    expect(getShishenMonthStrength("正财", chart)).toBe("死"); // 令克它（木克土=我克者）
  });

  it("庚金日主酉月（月令金气）：五关系交叉验证", () => {
    const chart = fakeChart("庚", "酉");
    expect(getShishenMonthStrength("劫财", chart)).toBe("旺");
    expect(getShishenMonthStrength("食神", chart)).toBe("相"); // 金生水
    expect(getShishenMonthStrength("偏印", chart)).toBe("休"); // 土生金
    expect(getShishenMonthStrength("正官", chart)).toBe("囚"); // 火克金（克我者）
    expect(getShishenMonthStrength("偏财", chart)).toBe("死"); // 金克木（我克者）
  });

  it("修复前后差异实证：勘误锁与乘时旺交叉验证", () => {
    // 庚日巳月本气丙火=七杀乘时→旺（C 段「当月令」增强路径实证）
    const chart = fakeChart("庚", "巳");
    expect(getShishenMonthStrength("七杀", chart)).toBe("旺");
    // 勘误锁①：庚日卯月（本气乙木）比劫金克令木→囚（修复前兜底误判'死'）
    const chart2 = fakeChart("庚", "卯");
    expect(getShishenMonthStrength("比肩", chart2)).toBe("囚");
    expect(getShishenMonthStrength("正财", chart2)).toBe("旺");
    expect(getShishenMonthStrength("伤官", chart2)).toBe("休"); // 水生木（它生令）
    expect(getShishenMonthStrength("正官", chart2)).toBe("相"); // 木生火（令生它）
    expect(getShishenMonthStrength("正印", chart2)).toBe("死"); // 木克土（令克它）
    // 勘误锁②：甲日戌月（本气戊土）偏印水被令克（土克水）→死（修复前误判'囚'）
    const chart3 = fakeChart("甲", "戌");
    expect(getShishenMonthStrength("偏印", chart3)).toBe("死");
    expect(getShishenMonthStrength("比肩", chart3)).toBe("囚"); // 木克土=它克令
    expect(getShishenMonthStrength("七杀", chart3)).toBe("相"); // 土生金（令生它）
  });
});

describe("B342 三大增强函数真盘行为", () => {
  const chart = calculateBazi("1990-05-15 10:30:00", 116.4, 39.9, "Asia/Shanghai", "男", true);
  const scoring = calculateBaziScoring(chart);

  it("标准盘：庚午年辛巳月庚辰日辛巳时，七杀格", () => {
    expect(chart.day.gan + chart.day.zhi).toBe("庚辰");
    expect(chart.month.gan + chart.month.zhi).toBe("辛巳");
    expect(scoring.geJuName).toBe("七杀格");
  });

  it("月令旺衰增强：七杀当令输出增强文案（庚金巳月七杀=丙火乘时旺）", () => {
    const out = enhanceReadingWithChartContext(
      mkReading("七杀攻身", "七杀入命主压力大，竞争激烈。"), chart, scoring,
    );
    expect(out).toContain("【命盘特异性分析】");
    expect(out).toContain("七杀当月令");
    expect(out).toContain("得月令之气，力量充沛");
  });

  it("日干特性增强与基础回归：无匹配条件时输出不变", () => {
    const base = mkReading("食神主性格温和", "食神入命主性格温和，为人宽厚。");
    const out = enhanceReadingWithChartContext(base, chart, scoring);
    expect(out).toContain("日主庚金，刚毅果决");
    // 食伤（水）在巳月为囚、非本气十神——不触发月令增强，输出仅日干特性一句
    expect(out).not.toContain("当月令");
  });

  it("analyzeTenGodChain：比劫/印星有力链路输出", () => {
    const chain = analyzeTenGodChain(chart, scoring);
    // B344 勘误后官杀（正官5+七杀10=15）重获真实分值，升至第二有力组（原 bug 下恒 0 由印星 12 顶位）
    expect(chain).toContain("比劫（36分）和官杀（15分）");
    expect(chain).toContain("印星生比劫");
  });

  it("generatePatternDetailedAnalysis：正官格庚日特异性句+置信度分档", () => {
    const pat = { patternName: "正官格", confidence: 0.95, favorableElements: ["土", "金"], implications: "基础含意" };
    const out = generatePatternDetailedAnalysis(pat as never, chart, scoring);
    expect(out).toContain("庚金遇丁火如矿经炉炼，百炼成钢，主武职权贵");
    expect(out).toContain("格局清纯无破");
    // 低置信度分档
    const low = generatePatternDetailedAnalysis({ ...pat, confidence: 0.5 } as never, chart, scoring);
    expect(low).toContain("格局不甚纯粹");
  });
});
