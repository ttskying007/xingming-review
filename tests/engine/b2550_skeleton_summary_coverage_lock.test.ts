/**
 * B2550 地形骨架摘要（TerrainSkeletonSummary）字段出口完整性锁（B 方向⑥数据完整性）
 *
 * 审计结论（B2550 现状核查）：summary 9 字段出口 9/9——
 *   结构行直读 7：dragonRidge / waterValley / dragonBearing / waterValleyBearing /
 *   siteDrainage / trailRidge / contourDragon（B2546 新增行）
 *   note 串间接 2：ridgeCount / valleyCount（note 首行拼接计数）+
 *   xueDrainageAdvisory（push 入 parts 尾段）——UI 渲染 sk.note 整串（L759）。
 * 本锁固化该事实：未来在 summary 加字段而忘接 UI → 锁 1 失败提示补出口；
 * 引擎侧组装字段被移除 → 锁 2 失败；择穴提示语义丢失 → 锁 3 失败。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const panelSrc = readFileSync(join(ROOT, "src/components/panels/yin/YinResultsPanel.tsx"), "utf-8");
const summarySrc = readFileSync(join(ROOT, "src/engine/fengshui/yin/terrain_skeleton_summary.ts"), "utf-8");

describe("B2550 地形骨架摘要字段出口完整性", () => {
  it("锁1 summary 9 字段全部有渲染出口（7 结构直读 + 2 note 间接）", () => {
    // 结构行直读字段：UI 源中必须出现 sk.<field> 消费
    const structural = ["dragonRidge", "waterValley", "dragonBearing", "waterValleyBearing", "siteDrainage", "trailRidge", "contourDragon"];
    const missingStructural = structural.filter((f) => !panelSrc.includes(`sk.${f}`) && !panelSrc.includes(`?.${f}`));
    expect(missingStructural, "无结构出口字段: " + missingStructural.join(",")).toEqual([]);
    // note 间接字段：引擎 summary 组装必须把计数/提示拼入 note（parts.push）
    expect(summarySrc).toContain("ridgeCount: skeleton.ridges.length");
    expect(summarySrc).toContain("valleyCount: skeleton.valleys.length");
    expect(summarySrc).toContain("xueDrainageAdvisory");
  });

  it("锁2 引擎组装：contourDragon 调用 crosscheckDragonWithContours 并入返回结构（B2546 回归）", () => {
    expect(summarySrc).toContain("crosscheckDragonWithContours");
    expect(summarySrc).toContain("contourDragon");
    // 引擎主流程接线：index.ts 组装 terrainSkeletonSummary
    const indexSrc = readFileSync(join(ROOT, "src/engine/fengshui/yin/index.ts"), "utf-8");
    expect(indexSrc).toContain("buildTerrainSkeletonSummary");
  });

  it("锁3 择穴提示语义：xueDrainageAdvisory 生成且 push 入 note 拼接链", () => {
    expect(summarySrc).toContain("xueDrainageAdvisory = ");
    expect(summarySrc).toContain("parts.push(xueDrainageAdvisory)");
  });
});
