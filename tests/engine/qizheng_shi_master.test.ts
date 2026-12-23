/**
 * 明译天文书以事取主星测试（B119 深度文献补全；B328 诚实化）
 *
 * ★B328 勘误：本地语料库未收录《明译天文书》，d5168.com 转录不可作本地
 * 校勘锚；本表降级 developer_note 通行口径（分事取主星+三合六合吉照）。
 * 引文为外部转录参考，测试不得声称语料实锚。
 */
import { describe, it, expect } from "vitest";
import { SHI_MASTER_STAR, shiMasterStar, shiSuccessByAspect } from "../../src/engine/qizheng/qizheng_shi_master.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("以事取主星（明译天文书分事用神）", () => {
  it("求官以太阳为主（原文例）", () => {
    expect(SHI_MASTER_STAR["官"]).toBe("太阳");
  });
  it("身主以月（太阴）", () => {
    expect(SHI_MASTER_STAR["身"]).toBe("太阴");
    expect(SHI_MASTER_STAR["财"]).toBe("太阴");
  });
  it("shiMasterStar 未收录返回 undefined", () => {
    expect(shiMasterStar("不存在的")).toBeUndefined();
  });
});

describe("三合六合吉照定成败（明译天文书）", () => {
  it("三合（距 4 宫）→ 事成", () => {
    const r = shiSuccessByAspect("官", 0, 4);
    expect(r.success).toBe(true);
    expect(r.reason).toContain("三合");
  });
  it("六合（距 1 宫）→ 事成", () => {
    const r = shiSuccessByAspect("官", 0, 1);
    expect(r.success).toBe(true);
    expect(r.reason).toContain("六合");
  });
  it("无吉照（距 2 宫）→ 事缓", () => {
    const r = shiSuccessByAspect("官", 0, 2);
    expect(r.success).toBe(false);
    expect(r.reason).toContain("事缓");
  });
  it("未收录事类 → 不成功且说明", () => {
    const r = shiSuccessByAspect("不存在", 0, 0);
    expect(r.success).toBe(false);
    expect(r.reason).toContain("未收录");
  });
});

describe("接入星格特征（源码溯源）", () => {
  it("qizheng_classic_link 引用分事用神并含明译天文书注释", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_classic_link.ts"), "utf-8");
    expect(src).toContain("SHI_MASTER_STAR");
    expect(src).toContain("明译天文书");
    expect(src).toContain("如求官则以太阳为主");
  });
});
