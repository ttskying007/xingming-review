/**
 * B1436：寻龙（dragonTrace）视图黑屏修复测试锁。
 *
 * 用户 P0 反馈：阴宅 3D「寻龙」视图切换后黑屏。
 * 根因：B1343 将垂直夸张提到 1.8~2.5 后，峰顶场景 Y = exaggeration×0.15W 最高
 * 0.375W，而 setDragonTraceView 相机高度固定 0.4W——相机贴着祖山山脊，视线被
 * 山体表面遮挡（深空黑背景）→ 黑屏。夸张滑条开到 2.5 必现。
 * 修复：dragonTraceCameraPose 纯函数——相机高度 max(0.4W, 峰顶Y+0.12W)，
 * NaN path 逐点防御返回 null（engine 回退 setOverviewCamera）。
 */
import { describe, it, expect } from 'vitest';
import { dragonTraceCameraPose } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

/** 合成投影：平坦地表（y=0），x=lat 缩放、z=lng 缩放，NaN 透传 */
const flatProject = (lat: number, lng: number) => ({
  x: lat * 1000,
  y: 0,
  z: lng * 1000,
});

const MAIN_PATH: [number, number][] = [
  [30.0, 120.0],
  [30.01, 120.01],
  [30.02, 120.02],
  [30.03, 120.03],
  [30.04, 120.04],
];

describe('B1436 dragonTraceCameraPose 寻龙视角相机位姿', () => {
  it('高夸张 2.5：相机 Y 严格高于峰顶场景 Y + 0.12W（黑屏根因修复）', () => {
    const W = 1200;
    const pose = dragonTraceCameraPose(MAIN_PATH, flatProject, 2.5, W);
    expect(pose).not.toBeNull();
    const peakY = 2.5 * (W * 0.15); // 450
    // 旧实现 h=0.4W=480 仅高于峰顶 30 → 贴脸飞遮挡；现必须 ≥ 峰顶+0.12W
    expect(pose!.camPos.y).toBeGreaterThanOrEqual(peakY + W * 0.12 - 1e-9);
    expect(pose!.camPos.y).toBe(594); // max(480, 450+144)=594
  });

  it('低夸张 1.0：保持旧行为相机高度 0.4W（不回退观感）', () => {
    const W = 1000;
    const pose = dragonTraceCameraPose(MAIN_PATH, flatProject, 1.0, W);
    expect(pose!.camPos.y).toBe(400);
  });

  it('夸张 1.8（B1343 下限）：相机高度同样锁在峰顶之上', () => {
    const W = 1000;
    const pose = dragonTraceCameraPose(MAIN_PATH, flatProject, 1.8, W);
    const peakY = 1.8 * (W * 0.15); // 270
    expect(pose!.camPos.y).toBeGreaterThanOrEqual(peakY + W * 0.12 - 1e-9);
  });

  it('lookAt 目标为主脉中点地表上方 0.01W（沿脉俯瞰而非平面中点）', () => {
    const W = 1000;
    const pose = dragonTraceCameraPose(MAIN_PATH, flatProject, 2.0, W)!;
    const mid = MAIN_PATH[Math.floor(MAIN_PATH.length / 2)];
    expect(pose.target.x).toBeCloseTo(mid[0] * 1000, 6);
    expect(pose.target.z).toBeCloseTo(mid[1] * 1000, 6);
    expect(pose.target.y).toBeCloseTo(W * 0.01, 6);
  });

  it('NaN path 逐点防御：任一端点/中点坐标 NaN → null（engine 回退总览）', () => {
    expect(dragonTraceCameraPose([[NaN, 120], [30, 121]], flatProject, 2.0, 1000)).toBeNull();
    expect(dragonTraceCameraPose([[30, 120], [30, NaN]], flatProject, 2.0, 1000)).toBeNull();
    expect(
      dragonTraceCameraPose([[30, 120], [30.5, 120.5], [31, NaN as unknown as number]], flatProject, 2.0, 1000),
    ).toBeNull();
  });

  it('path 不足 2 点 / 非数组 → null（保持旧有 fallback 语义）', () => {
    expect(dragonTraceCameraPose([[30, 120]], flatProject, 2.0, 1000)).toBeNull();
    expect(dragonTraceCameraPose([] as [number, number][], flatProject, 2.0, 1000)).toBeNull();
    expect(dragonTraceCameraPose(null as unknown as [number, number][], flatProject, 2.0, 1000)).toBeNull();
  });

  it('相机 Y 与峰顶关系不变量扫描：夸张 0.9~2.5 全带相机严格高于峰顶', () => {
    const W = 1500;
    for (let ex = 0.9; ex <= 2.51; ex += 0.1) {
      const pose = dragonTraceCameraPose(MAIN_PATH, flatProject, ex, W)!;
      const peakY = ex * (W * 0.15);
      expect(pose.camPos.y).toBeGreaterThan(peakY);
    }
  });
});
