/**
 * 补遗（2026-08-16-yinxing-xingjia-p0-exec.md 遗留项）：
 * M7-T7.2 龙脉管道距离 LOD——远景 0.5× 半径。
 *
 * 规格（2026-08-14-yinxing-xingjia-quantify-design.md §T7.2）：
 * "龙脉管道距离 LOD（近距 1.0× / 远景 0.5× 半径，按距离渐近/渐远渲染半径切换）"。
 *
 * 实现：computeVeinLodScale 纯函数（相机距离 → 半径缩放因子，线性过渡），
 * buildDragonVeins 记录 veinLodMeshes（mesh + baseRadius + 路径中点），
 * updateVeinLOD 沿 updateLabelLOD 模式每 15 帧改写 aRadius attribute（免重建管道）。
 *
 * 断言方式：纯函数直接 import 单测；引擎接线（3D 引擎强依赖 WebGL，无法实例化）
 * 采用源码级静态断言（与 yin_pipeline_coverage.test.ts 同模式）。
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { computeVeinLodScale } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const ROOT = path.resolve(__dirname, '..', '..');
const engineSrc = fs.readFileSync(
  path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);

describe('M7-T7.2: computeVeinLodScale 距离 LOD 纯函数', () => {
  it('近距（≤ nearDist）→ 1.0×（近景半径不变）', () => {
    expect(computeVeinLodScale(0, 100)).toBe(1.0);
    expect(computeVeinLodScale(0, 100, 20)).toBe(1.0);
    expect(computeVeinLodScale(20, 100, 20)).toBe(1.0);
  });

  it('远景（≥ farDist）→ 0.5×（远景半径减半）', () => {
    expect(computeVeinLodScale(100, 100)).toBe(0.5);
    expect(computeVeinLodScale(200, 100)).toBe(0.5);
  });

  it('中间距离线性过渡（中点 → 0.75×）', () => {
    expect(computeVeinLodScale(50, 100)).toBeCloseTo(0.75, 10);
    expect(computeVeinLodScale(30, 100, 20)).toBeCloseTo(0.9375, 10);
  });

  it('边界防御：farDist ≤ nearDist → 0.5；NaN/负距 → 1.0', () => {
    expect(computeVeinLodScale(10, 0, 20)).toBe(0.5); // 无效区间按最远档
    expect(computeVeinLodScale(NaN, 100)).toBe(1.0);
    expect(computeVeinLodScale(-5, 100)).toBe(1.0);
  });
});

describe('M7-T7.2: 龙脉管道距离 LOD 引擎接线（源码级静态断言）', () => {
  it('导出 computeVeinLodScale 模块级纯函数', () => {
    expect(typeof computeVeinLodScale).toBe('function');
  });

  it('类成员声明 veinLodMeshes（mesh + baseRadius + 路径中点）', () => {
    expect(engineSrc).toMatch(/private veinLodMeshes: \{ mesh: THREE\.Mesh; baseRadius: number[^}]*\}\[\] = \[\]/);
  });

  it('buildDragonVeins 管道创建后记录 veinLodMeshes（含路径中点 center）', () => {
    expect(engineSrc).toContain('this.veinLodMeshes.push({');
    // 路径中点取自平滑后路径中点（smoothed[Math.floor(smoothed.length / 2)]）
    expect(engineSrc).toMatch(/center: smoothed\[Math\.floor\(smoothed\.length \/ 2\)\]/);
  });

  it('updateVeinLOD 方法存在且改写 aRadius attribute 生效', () => {
    expect(engineSrc).toContain('private updateVeinLOD(): void');
    expect(engineSrc).toContain('aRadius.needsUpdate = true');
  });

  it('updateVeinLOD 远距阈值与标签 LOD 一致（terrainWidth * 1.6）', () => {
    const fnStart = engineSrc.indexOf('private updateVeinLOD(): void');
    expect(fnStart).toBeGreaterThan(-1);
    const fnEnd = engineSrc.indexOf('\n  }', fnStart);
    const fnBody = engineSrc.slice(fnStart, fnEnd);
    expect(fnBody).toContain('this.terrainWidth * 1.6');
    expect(fnBody).toContain('computeVeinLodScale(');
  });

  it('update 循环每帧调用 updateVeinLOD（updateLabelLOD 同模式）', () => {
    expect(engineSrc).toContain('this.updateVeinLOD();');
  });
});
