/**
 * 暗加/相通（通关）测试（B109 补全；B325 语料对拍勘误）
 *
 * B325 勘误：旧版引 d5168.com《望斗经》转录——本地语料库无《望斗经》文件，
 * 其中「通关=顺数递加（子加丑丑加寅一途而推）」grep 语料零命中（唯一「一途
 * 而推」在《三命通会》为方法论陈述），实锤伪造引用。真实语料锚：
 * - 《三命滴髓》（sanming_dimi.txt 逐字）：「子卯相通丑寅相通辰亥相通巳戌相通
 *   午酉相通未申相通如人立命子通关卯若卯宫有禄贵殿驾…一生吉利如通刄刼破碎
 *   …一生迍蹇」——通关≡相通组双向配对，非顺数递加；暗加宫吉星一生吉利、
 *   凶星（刄刼破碎）一生迍蹇。
 * - 《星明宗括》（xingming_zongkuo.txt）：「通关以寅关丑」「辰与亥通关」互证。
 * - 《星学大成》（xingxue_dacheng.txt）加盘：「正者正盘暗者加盘天机祸福多在
 *   加盘」「暗中有救」。
 */
import { describe, it, expect } from "vitest";
import { ANJIA_PAIRS, anjiaOf } from "../../src/engine/qizheng/qizheng_angjia.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("暗加六组（《三命滴髓》相通例）", () => {
  it("六组配对完整（巳戌方向为 B325 修正对）", () => {
    expect(ANJIA_PAIRS).toHaveLength(6);
    expect(ANJIA_PAIRS).toContainEqual(["子", "卯"]);
    expect(ANJIA_PAIRS).toContainEqual(["丑", "寅"]);
    expect(ANJIA_PAIRS).toContainEqual(["辰", "亥"]);
    expect(ANJIA_PAIRS).toContainEqual(["巳", "戌"]);
    expect(ANJIA_PAIRS).toContainEqual(["午", "酉"]);
    expect(ANJIA_PAIRS).toContainEqual(["未", "申"]);
  });

  it("anjiaOf 双向可查（含巳↔戌）", () => {
    expect(anjiaOf("子")).toBe("卯");
    expect(anjiaOf("卯")).toBe("子");
    expect(anjiaOf("辰")).toBe("亥");
    expect(anjiaOf("亥")).toBe("辰");
    expect(anjiaOf("巳")).toBe("戌");
    expect(anjiaOf("戌")).toBe("巳");
  });

  it("覆盖十二支全域（六组×2=12 支无遗漏，语料「相通」全序）", () => {
    const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const covered = new Set(ANJIA_PAIRS.flat());
    expect(covered.size).toBe(12);
    for (const z of ZHI) expect(covered.has(z)).toBe(true);
  });

  it("非法支返回 null", () => {
    expect(anjiaOf("")).toBe(null);
    expect(anjiaOf("星")).toBe(null);
  });
});

describe("语料直锚（B325 红线：引用必须可 grep 语料库）", () => {
  it("《三命滴髓》相通六组逐字存在", () => {
    const dimi = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/sanming_dimi.txt"), "utf-8");
    expect(dimi).toContain("子卯相通丑寅相通");
    expect(dimi).toContain("巳戌相通");
    expect(dimi).toContain("午酉相通");
    expect(dimi).toContain("未申相通");
  });

  it("《三命滴髓》立命子通关卯（通关≡相通组实证）", () => {
    const dimi = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/sanming_dimi.txt"), "utf-8");
    expect(dimi).toContain("如人立命子通");
    // 通关例即暗加配对：子命通关卯 = anjiaOf(子)=卯（非顺数+1）
    expect(anjiaOf("子")).toBe("卯");
  });

  it("《星明宗括》通关互证（寅关丑/辰与亥）", () => {
    const zk = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/xingming_zongkuo.txt"), "utf-8");
    expect(zk).toContain("通关以寅关丑");
    expect(zk).toContain("辰与亥通关");
    expect(anjiaOf("寅")).toBe("丑");
    expect(anjiaOf("辰")).toBe("亥");
  });
});

describe("暗加接入代码溯源（B325 换锚后）", () => {
  it("qizheng_liunian_engine 暗加补断锚《三命滴髓》相通例", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_liunian_engine.ts"), "utf-8");
    expect(src).toContain("暗加宫");
    expect(src).toContain("暗中有吉");
    expect(src).toContain("相通例");
    // B325 红线：不再以《望斗经》作为出处引用（reasons 括号锚定模式）；
    // 勘误记录中提及旧源属诚实化标注，不算引用
    expect(src).not.toContain("（《望斗经");
  });

  it("qizheng_angjia.ts 头注语料锚定（三命滴髓/星明宗括/星学大成）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_angjia.ts"), "utf-8");
    expect(src).toContain("三命滴髓");
    expect(src).toContain("星明宗括");
    expect(src).toContain("xingxue_dacheng.txt");
    expect(src).toContain("通关≡相通组");
    expect(src).toContain("★B325 勘误记录");
  });
});
