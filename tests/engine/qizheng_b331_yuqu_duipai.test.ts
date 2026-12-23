/**
 * 玉衢真经/倒限要诀换锚对拍测试（B331 引文红线审计）
 *
 * ★B331 勘误实锤：B105/B106/B107 三批引文署《壁奥经》（d5168.com 转录），
 * 本地语料全域未收录《壁奥经》。逐句对拍发现：
 * ① 「八煞有星权不小，七强无防贱堪言」实锚《星学大成》收录《玉衢真经》
 *    篇（篇名「玉衢真经　太史星翁刘世民编缉」@xingxue_dacheng.txt，d5168
 *    旧文「不少」「无曜富难言」系讹字）；
 * ② 「凡命忌星行限十有九凶，日生火，夜生土为煞则灾重」实锚《张果星宗·
 *    倒限要诀》段（昼火夜土忌行限机制同源）；
 * ③ 「忌星行限福星救却増寿算灭灾危」实锚《星学大成》。
 * 源码引文与 reason 输出全部换锚；伪署《壁奥经》不得残留于活引用。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const readCorpus = (f: string) =>
  readFileSync(path.resolve(process.cwd(), "docs/gj/txt", f), "utf-8");

const XINGXUE = readCorpus("xingxue_dacheng.txt");
const ZHANGGUO = readCorpus("zhangguo_xingzong.txt");

describe("B331 语料直锚", () => {
  it("《星学大成》收录《玉衢真经》篇（篇名+编者实锚）", () => {
    expect(XINGXUE).toContain("玉衢真经");
    expect(XINGXUE).toContain("太史星翁刘世民编缉");
  });

  it("「八煞有星权不小，七强无防贱堪言」语料实文（旧讹字不得命中）", () => {
    expect(XINGXUE).toContain("八煞有星权不小");
    expect(XINGXUE).toContain("七强无防贱堪言");
    expect(XINGXUE).not.toContain("八煞有星权不少"); // d5168 讹字
    expect(XINGXUE).not.toContain("七强无曜富难言"); // d5168 讹字
  });

  it("《张果星宗·倒限要诀》「凡命忌星行限十有九凶，日生火，夜生土为煞」实锚", () => {
    expect(ZHANGGUO).toContain("凡命忌星行限十有九凶");
    expect(ZHANGGUO).toContain("日生火，夜生土为煞");
  });

  it("《星学大成》「忌星行限福星救却増寿算灭灾危」实锚；「洞微最怕忌辰星」零命中", () => {
    expect(XINGXUE).toContain("忌星行限福星救");
    // 全语料域内《壁奥经》未收录（d5168 转录四句不采）
    expect(XINGXUE).not.toContain("洞微最怕忌辰星");
    expect(ZHANGGUO).not.toContain("洞微最怕忌辰星");
  });
});

describe("B331 源码换锚锁定", () => {
  const readSrc = (p: string) =>
    readFileSync(path.resolve(process.cwd(), p), "utf-8");

  it("liunian_engine：八煞/忌星两规则换锚《星学大成·玉衢真经》《张果星宗》", () => {
    const src = readSrc("src/engine/qizheng/qizheng_liunian_engine.ts");
    expect(src).toContain("八煞有星权不小");
    expect(src).toContain("凡命忌星行限十有九凶");
    expect(src).toContain("《星学大成·玉衢真经》");
    expect(src).not.toContain("（《壁奥经》行限论）"); // 活引用伪署不得残留
    expect(src).not.toContain("（《壁奥经》八煞");
    expect(src).toContain("B331"); // 勘误记录在案
  });

  it("classic_link：七强无曜换锚《星学大成·玉衢真经》", () => {
    const src = readSrc("src/engine/qizheng/qizheng_classic_link.ts");
    expect(src).toContain("七强无防贱堪言");
    expect(src).not.toContain("七强无曜富难言：强宫"); // 完整引用模式（头注勘误提及不算）
    expect(src).toContain("B331");
  });

  it("机制行为不变：七强宫吉曜阈值与忌星加减分逻辑保持（导入烟测）", async () => {
    const link = await import("../../src/engine/qizheng/qizheng_classic_link.ts");
    expect(typeof link.extractQizhengFeatures).toBe("function");
    const engine = await import("../../src/engine/qizheng/qizheng_liunian_engine.ts");
    expect(typeof engine.generateQizhengLiunianReport).toBe("function");
  });
});
