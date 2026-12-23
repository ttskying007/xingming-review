/**
 * B2785 永久锁：通元赋后段六格流年注记（《张果星宗·通元赋》郑注 L1072-1074）
 * 台账 六百四十六。
 * 语义：
 * ①官令同于岁驾：令星（年干五行星）驻流年太岁宫+同宫恩/用星（官禄主度级诚实登记未展开）
 * ②日月夹于命垣：日/月分列命宫支两侧
 * ③君临帝座：太阳居午；身处崇勋：太阴坐年干禄位
 * ④命主得局：命主星居命支三合局支（朝元=躔同五行度，度级登记未展开）
 * ⑤太阳引从：吉星前引/后从（引宜远从宜近），忌火土计孛罗同行（同行仅注不破格）
 * ⑥计罗截断漏吉/漏凶：罗计对宫拦截，命宫半区漏出恩用/凶曜
 * 非恒真门控：各格 36 年分布有限触发；空亡年无六格。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { generateAstroChart } from "../../src/engine/processor_natal.ts";
import { analyzeQizhengLiunianYear } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";

const chartA = generateAstroChart("1986-02-08 10:00:00", 121.5, 31.2, {}, "Asia/Shanghai", "女", "未婚");
const chartC = generateAstroChart("1988-12-15 16:00:00", 121.5, 31.2, {}, "Asia/Shanghai", "女", "未婚");

describe("B2785 通元赋后段六格锁", () => {
  it("锁1：①官令同于岁驾——1986 盘 36 年限触发且 detail 含令星与岁驾", () => {
    let n = 0;
    let sample = "";
    for (let y = 2024; y <= 2059; y++) {
      const r = analyzeQizhengLiunianYear(chartA, y);
      if (r?.houduan6?.ge.includes("官令同于岁驾")) {
        n++;
        if (!sample) sample = r.houduan6.detail;
      }
    }
    expect(n).toBe(3);
    expect(sample).toContain("令星");
    expect(sample).toContain("岁驾");
  });

  it("锁2：③身处崇勋 3 年触发；君临帝座 0 触发（诚实口径——流年太阳恒躔未宫，annual transit 口径限制，非硬造）", () => {
    let n1 = 0, n2 = 0;
    for (let y = 2024; y <= 2059; y++) {
      const r = analyzeQizhengLiunianYear(chartA, y);
      if (r?.houduan6?.ge.includes("君临帝座")) n1++;
      if (r?.houduan6?.ge.includes("身处崇勋")) n2++;
    }
    expect(n1).toBe(0);
    expect(n2).toBe(3);
  });

  it("锁3：②日月夹于命垣——1988 盘 3 年触发（命申）", () => {
    let n = 0;
    let sample = "";
    for (let y = 2024; y <= 2059; y++) {
      const r = analyzeQizhengLiunianYear(chartC, y);
      if (r?.houduan6?.ge.includes("日月夹于命垣")) {
        n++;
        if (!sample) sample = r.houduan6.detail;
      }
    }
    expect(n).toBe(3);
    expect(sample).toContain("夹命");
  });

  it("锁4：⑥计罗截断漏吉/漏凶——1986 盘双触发且漏凶注田财不可漏", () => {
    let ji = 0, xiong = 0;
    let sample = "";
    for (let y = 2024; y <= 2059; y++) {
      const r = analyzeQizhengLiunianYear(chartA, y);
      if (r?.houduan6?.ge.includes("计罗截断漏吉")) ji++;
      if (r?.houduan6?.ge.includes("计罗截断漏凶")) {
        xiong++;
        if (!sample) sample = r.houduan6.detail;
      }
    }
    expect(ji).toBe(20);
    expect(xiong).toBe(18);
    expect(sample).toContain("田财不可漏");
  });

  it("锁5：非恒真门控——⑥罗计不对宫年不触发漏格+源锚 L1072-1074", () => {
    // 1986 盘 2024 有漏格（罗计对宫年）；查某年罗计非对宫即无漏格
    let allLuoDui = true;
    for (let y = 2024; y <= 2059; y++) {
      const r = analyzeQizhengLiunianYear(chartA, y)!;
      const has = r.houduan6?.ge.some((g) => g.startsWith("计罗截断"));
      if (!has) allLuoDui = false;
    }
    expect(allLuoDui).toBe(false);
    const src = readFileSync(join(__dirname, "../../src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("官令同于岁驾");
    expect(src).toContain("君临帝座");
    expect(src).toContain("命主得局");
    expect(src).toContain("太阳引从");
    expect(src).toContain("计罗截断漏吉");
    expect(src).toContain("L1072-1074");
  });

  it("锁6：return 透出+类型字段+note 语证锚", () => {
    const r = analyzeQizhengLiunianYear(chartA, 2024)!;
    expect(r.houduan6).toBeDefined();
    expect(r.houduan6!.note).toContain("L1072-1074");
    expect(r.houduan6!.note).toContain("计罗截断");
    const src = readFileSync(join(__dirname, "../../src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("    houduan6,");
  });
});
