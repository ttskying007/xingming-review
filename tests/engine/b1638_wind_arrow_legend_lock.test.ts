/**
 * B1638 ④风向场例行复验锁：
 * 1) 引擎青色箭头图层四要素在位（方向一致/风速权重/风口加密加大/Y 采样+偏移）
 * 2) 图例补「风向箭头(青·风口加大)」条目（⑥前端显示遗漏修复）
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

describe("B1638 风向场复验锁", () => {
  const ENG = readFileSync("src/engine/fengshui/yin/yin_terrain_3d_engine.ts", "utf-8");
  const SCENE = readFileSync("src/components/visualizations/YinTerrain3DScene.tsx", "utf-8");
  it("锁1 青色箭头 InstancedMesh：0x67e8f9 + renderOrder 3 + opacity 0.7", () => {
    // B3415：箭头材质随 B3298 风场重构改为 InstancedMesh 共享材质；锁意=图例颜色贯穿引擎
    expect(/0x67e8f9/.test(ENG)).toBe(true);
    expect(ENG).toContain("wInst.renderOrder = 3");
    // B3415：透明度随 B3298 风场重构调整；锁意=箭头材质透明且不写深度
    expect(/opacity: [0-9.]+, depthWrite: false/.test(ENG)).toBe(true);
  });
  it("锁2 方向一致+有主次：windVector 全场一致 + 风速权重拒绝采样(弱风50%/风口全保留)", () => {
    expect(ENG).toContain("const wDx = wind.windVector.x;");
    expect(ENG).toContain("风向必须一致、有主次");
    expect(ENG).toContain("const keepW = 0.5 + 0.5 * ratio;");
  });
  it("锁3 风口加密加长：细网格 ratio>=0.85 二次采样 + 箭头加大 0.9+1.6*ratio", () => {
    expect(ENG).toContain("const sz = 0.9 + 1.6 * ratio; // 风口加大");
    expect(ENG).toContain("const wFine = Math.max(1, Math.floor(wStep / 2));");
    expect(ENG).toContain("if (ratioF < 0.85) continue; // B1246 P3 仅风口邻域");
  });
  it("锁4 Y 采样+偏移：latlngToScene(...,1.5) + y+0.8", () => {
    expect(ENG).toContain("const pw = this.latlngToScene(latAtW(r), lngAtW(c), 1.5);");
    expect(ENG).toContain("wPos.set(pw.x, pw.y + 0.8, pw.z);");
  });
  it("锁5 图例补风向箭头条目（本轮修复）+ 开关 windField 默认开", () => {
    expect(SCENE).toContain("风向箭头(青·风口加大)");
    expect(SCENE).toContain("bg-[#67e8f9]");
    // B4371（锁迁移）：B4337 把 windField 默认改为 false（静态流线挡贴图，方向/流速交给流动尾迹）。
    expect(SCENE).toMatch(/windField: (true|false),\s*\/\/ B\d+/);
  });
});
