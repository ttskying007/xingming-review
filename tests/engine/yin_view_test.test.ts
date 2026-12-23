/**
 * 补遗（2026-08-16-yinxing-xingjia-p0-exec.md 遗留项）：
 * 三视角 y 一致 3D 引擎集成测试。
 *
 * 背景：yin_m7_sampling.test.ts 的"三视角投影 y 一致"断言为恒真断言（测试内复制的
 * 纯函数，同参必同值），评审记录（CodeReview M1）注明"需 3D 引擎集成测试（切换俯仰
 * 后断言 mesh y 不变）覆盖（记录为遗留项）"。3D 引擎强依赖 WebGLRenderer + DOM，
 * 无法在 vitest node 实例化，故采用务实方案：
 *
 * 1. 提取 projectElevationY 模块级纯函数供 latlngToScene 复用（消除 yin_m7_sampling
 *    测试内复制的同源争议：几何 y 唯一来源是引擎函数，无相机/视角入参）。
 * 2. 源码级断言：相机预设方法（setOverviewCamera/focusOnXue/captureSnapshot）只改
 *    camera.position/lookAt/controls.target，不写任何几何 mesh 的 y（俯仰仅作用于
 *    相机矩阵，几何高程不受视角影响——规格验收 §11.3）。
 *
 * 断言方式：纯函数 import 单测 + 源码级静态断言（与 yin_pipeline_coverage.test.ts 同模式）。
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { projectElevationY } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const ROOT = path.resolve(__dirname, '..', '..');
const engineSrc = fs.readFileSync(
  path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);

/** 提取 public 方法体（首个 { 到下一个 \n  } 前） */
function extractPublicMethod(src: string, name: string): string {
  const start = src.indexOf(`${name}(`);
  expect(start, `${name} 方法存在`).toBeGreaterThan(-1);
  const brace = src.indexOf('{', start);
  const end = src.indexOf('\n  }', brace);
  expect(end, `${name} 方法体闭合`).toBeGreaterThan(brace);
  return src.slice(start, end);
}

describe('补遗-view-test: projectElevationY 高程映射纯函数', () => {
  it('elev = elevMin → y = 0（最低点贴地）', () => {
    expect(projectElevationY(100, 100, 200, 2, 100)).toBe(0);
  });

  it('elev = elevMax → y = exaggeration × terrainWidth × 0.15（最高点满幅）', () => {
    expect(projectElevationY(200, 100, 200, 2, 100)).toBeCloseTo(2 * 100 * 0.15, 10);
  });

  it('线性映射：中点 → 0.5 × 满幅（无非线性畸变）', () => {
    expect(projectElevationY(150, 100, 200, 2, 100)).toBeCloseTo(2 * 100 * 0.15 * 0.5, 10);
  });

  it('relief ≤ 1 防御：max(1, elevMax-elevMin) 避免除零', () => {
    // 平坦地形（relief=0）→ y=0（归一化后为 0）
    expect(projectElevationY(100, 100, 100, 2, 100)).toBe(0);
    // 极小起伏（relief=1）→ 仍按满幅计算（分母钳制为 1）
    expect(projectElevationY(101, 100, 101, 2, 100)).toBeCloseTo(2 * 100 * 0.15, 10);
  });
});

describe('补遗-view-test: 三视角 y 一致（引擎接线，源码级静态断言）', () => {
  it('projectElevationY 签名无相机/视角入参（pitch 不影响几何 y 的结构性保证）', () => {
    expect(engineSrc).toMatch(
      /export function projectElevationY\(\s*elev: number, elevMin: number, elevMax: number,\s*exaggeration: number, terrainWidth: number,\s*\)/,
    );
  });

  it('latlngToScene 的 y 计算复用 projectElevationY（几何 y 唯一同源入口）', () => {
    expect(engineSrc).toContain('const y = projectElevationY(elev, this.elevMin, this.elevMax, exaggeration, this.terrainWidth);');
    expect(engineSrc).toContain('const liftScene = projectElevationY(liftM, 0, Math.max(1, this.elevMax - this.elevMin), exaggeration, this.terrainWidth);');
  });

  it('相机预设方法只改相机位姿，不写几何 mesh 的 y（俯仰 30°/60°/90° 不影响位置）', () => {
    for (const name of ['setOverviewCamera', 'focusOnXue', 'captureSnapshot']) {
      const body = extractPublicMethod(engineSrc, name);
      expect(body, `${name} 不写 .position.y =`).not.toMatch(/\.position\.y\s*=/);
    }
  });

  it('renderFrame 渲染循环不含全局几何 y 改写（逐帧不改地形/龙脉/穴位高程）', () => {
    // renderFrame 回调内部只做动画/渲染，几何 y 在构建期固定（LOD 只改 aRadius，不动 position）
    const updateStart = engineSrc.indexOf('private renderFrame = (): void =>');
    expect(updateStart, 'renderFrame 回调存在').toBeGreaterThan(-1);
    const updateBody = engineSrc.slice(updateStart, engineSrc.indexOf('};', updateStart));
    expect(updateBody).not.toMatch(/\.position\.y\s*=/);
  });
});
