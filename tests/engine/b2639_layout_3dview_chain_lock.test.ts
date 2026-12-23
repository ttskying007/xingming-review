/**
 * B2639 永久锁：家居/门店布局 3D 视图消费链审计（goal 契约 ⑥ 布局 UI 常驻维度）
 *
 * 审计发现：b1782/b1778/b1599 布局审计锁均未覆盖 Render3DView 3D 视图消费链——
 * FengshuiHomeLayoutPanel L542 将 design.energyDistribution/overallScore/furniturePlacements/
 * roomLuckData 传入 Render3DView，此链断链时 3D 视图静默缺层（能量场/房间吉凶着色不显示）。
 * 本锁锁定：引擎字段 → 面板 prop 传递 → Render3DView 消费 三段链路源锚。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const HOME = () => readFileSync("src/components/panels/FengshuiHomeLayoutPanel.tsx", "utf-8").replace(/\r\n/g, "\n");
const STORE = () => readFileSync("src/components/panels/FengshuiStoreLayoutPanel.tsx", "utf-8").replace(/\r\n/g, "\n");
const ENG = () => readFileSync("src/engine/fengshui/yang/residential_layout_engine.ts", "utf-8").replace(/\r\n/g, "\n");

describe("B2639 布局 3D 视图消费链", () => {
  it("锁1 家居面板→Render3DView prop 链完整（energyMaps/overallScore/roomLuck/furniture）", () => {
    const src = HOME();
    expect(src).toContain("energyMaps={design?.energyDistribution}");
    expect(src).toContain("overallScore={design?.overallScore}");
    expect(src).toContain("roomLuck={roomLuckData}");
    expect(src).toContain("furniture={furniturePlacements}");
  });

  it("锁2 引擎 ResidentialLayoutDesign 产出 energyDistribution 三场+passageEvidence 源锚", () => {
    const src = ENG();
    expect(src).toContain("wind: EnergyMap");
    expect(src).toContain("light: EnergyMap");
    expect(src).toContain("qi: EnergyMap");
    expect(src).toContain("passageEvidence?: PassageEvidence[]");
    expect(src).toContain("passageScoreAdjustment?: number");
  });

  it("锁3 家居/门店面板条文证据区块接线（YangPassageEvidenceSection 消费）", () => {
    const home = HOME();
    expect(home).toContain("design.passageEvidence");
    expect(home).toContain("design.passageScoreAdjustment");
    const store = STORE();
    expect(store).toContain("passageEvidence");
    expect(store).toContain("passageScoreAdjustment");
  });

  it("锁4 House3DScene 能量场真消费（energyMaps 三场体渲染源锚）", () => {
    const scene = readFileSync("src/components/visualizations/House3DScene.tsx", "utf-8").replace(/\r\n/g, "\n");
    expect(scene).toContain("energyMaps");
    expect(scene).toContain("map: energyMaps.qi");
    expect(scene).toContain("cfdMode === 'combined'");
  });
});
