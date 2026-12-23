/**
 * B1639 ⑤动画设置面板例行复验锁（无缺口批——固化现行状态）：
 * 全局总控/逐图层 4 项/四时钟消费/穴周减速+加密
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

describe("B1639 动画面板复验锁", () => {
  const ENG = readFileSync("src/engine/fengshui/yin/yin_terrain_3d_engine.ts", "utf-8");
  const SCENE = readFileSync("src/components/visualizations/YinTerrain3DScene.tsx", "utf-8");
  it("锁1 全局总控：⚡动画滑条 0.2~2.0 直调 flowSpeedScale，重建时保持", () => {
    expect(SCENE).toContain("⚡动画");
    expect(SCENE).toContain("engineRef.current.flowSpeedScale = v");
    expect(SCENE).toContain("flowSpeedScale: animSpeedRef.current");
  });
  it("锁2 逐图层 4 项：水流/气场/龙脉/风 0.2~2 免重建直调引擎倍率", () => {
    expect(SCENE).toContain("['water', '🌊 水流', 'layerSpeedWater']");
    expect(SCENE).toContain("['qi', '✨ 气场', 'layerSpeedQi']");
    expect(SCENE).toContain("['dragon', '🐉 龙脉', 'layerSpeedDragon']");
    expect(SCENE).toContain("['wind', '🌬 风', 'layerSpeedWind']");
  });
  it("锁3 引擎四时钟消费：water 逐帧乘 + qi/wind/dragon 独立时钟", () => {
    expect(ENG).toContain("(this.flowSpeedScale || 1) * (this.layerSpeedWater || 1)");
    expect(ENG).toContain("this.qiClock += dtAnim * (this.layerSpeedQi || 1)");
    expect(ENG).toContain("this.windClock += dtAnim * (this.layerSpeedWind || 1)");
    expect(ENG).toContain("this.dragonClock += dtAnim * (this.layerSpeedDragon || 1)");
  });
  it("锁4 穴周减速：aXueSlow attribute + shader qiSpd 上限 60%", () => {
    expect(ENG).toContain("attribute float aXueSlow;");
    expect(ENG).toContain("'qiSpd *= 1.0 - 0.6 * aXueSlow;'");
    // B3850：主循环用预计算坐标 sxp/szp
    expect(ENG).toContain("slows.push(xueSlowAt(sxp, szp))");
  });
  it("锁5 穴周加密：B1201 后半半步长×4 + B1633 加密段全程减速 slow=1", () => {
    expect(ENG).toContain("B1201 后半：穴周箭头加密汇聚");
    expect(ENG).toContain("slows.push(1); // B1342：穴周加密段箭头全程减速");
  });
});
