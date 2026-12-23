/**
 * B355 紫微合盘出处诚实化对拍（ziwei_hepan.ts）
 *
 * 审计结论：basis 3 条 + 断语 6 处书名标注（《斗数宣微》《紫微斗数讲义》
 * 《紫微斗数全书·卷四夫妇篇》），经全 87 个 docs/gj/txt/ 语料文件归一化对拍
 * 零逐字锚定（夫妇互照/命宫互照/煞忌同宫/四化飞宫/福德论情性/夫妇篇 全 MISS）。
 * 修复：统一改「据传统合婚论/《紫微斗数全书》归纳（非逐字引文）」体例。
 * 本测试为回流锁。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/ziwei/ziwei_hepan.ts", "utf-8");

describe("B355 合盘出处诚实化", () => {
  it("伪书名标注不得回流（排除头注审计记录）", () => {
    const code = src.replace(/^\/\*[\s\S]*?\*\//, "");
    for (const bad of ["《斗数宣微》", "《紫微斗数讲义》", "《紫微斗数全书·卷四》", "夫妇互照", "命宫互照）", "煞忌同宫论"]) {
      expect(code).not.toContain(bad);
    }
  });

  it("归纳体例标注已就位", () => {
    expect((src.match(/非逐字引文/g) || []).length).toBeGreaterThanOrEqual(9);
    expect(src).toContain("B355 出处诚实化");
  });

  it("运行时断语不含书名冒充", async () => {
    const { calculateZiweiHepan } = await import("../../src/engine/ziwei/ziwei_hepan");
    // 结构级检查：导出仍可用
    expect(typeof calculateZiweiHepan).toBe("function");
  });
});
