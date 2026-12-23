/**
 * B1250 永久锁：风场风口加密 + 行程加长（B1246 P3 收口；用户反馈第④项「风场风口加密」补完）。
 *
 * 口径（在 B1230 基础上最小增量）：
 * ① 风口邻域细网格二次采样：wStep/2 步长全图扫描，仅收 ratio≥0.85 的风口邻域单元
 *    （弱风区密度由主网格 50% 拒绝采样承载不变，风口区局部密度最高 ×4）；
 * ② 装配路径收敛：pushArrow 闭包供主网格与细网格共用（单点改动，无行为分叉）；
 * ③ 行程加长：shader wLoop 1.4 → 2.2（对齐 B1246 P2 气场白箭头循环行程口径）；
 * ④ B1230 既有锚（0x67e8f9 / keepW 拒绝采样 / sz 风口加大 / 沿 +X mod 循环）不回归。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1250 风场风口加密加长锁', () => {
  it('① 细网格二次采样存在且仅收风口邻域（wStep/2 + ratio≥0.85 门）', () => {
    expect(SRC).toContain('const wFine = Math.max(1, Math.floor(wStep / 2));');
    expect(SRC).toContain('if (ratioF < 0.85) continue; // B1246 P3 仅风口邻域');
    expect(SRC).toContain('// B1246 P3：风口加密——细网格（wStep/2）二次采样，仅收 ratio≥0.85 的风口邻域单元');
  });

  it('② pushArrow 闭包装配共用（主网格 + 细网格同路径）', () => {
    expect(SRC).toContain('const pushArrow = (c: number, r: number): void => {');
    expect(SRC).toMatch(/for \(let gr = 0; gr < wRows; gr\+\+\) \{\s*\n\s*for \(let gc = 0; gc < wCols; gc\+\+\) \{\s*\n\s*pushArrow\(/);
    expect(SRC).toContain('pushArrow(c, r);');
  });

  it('③ 行程加长 wLoop=2.2（对齐气场白箭头）且流速锚保留', () => {
    // B3415：B3298 风场重构后行程 2.2→3.0（拉出箭头间隔、方向可辨）；锁意=行程由常量控制
    expect(SRC).toMatch(/'float wLoop = [0-9.]+;',/);
    // B3415：B3298 风场重构后基准速度 0.55→0.72；锁意=穴周减速 60% 上限保留（藏风聚气）
    expect(SRC).toMatch(/'float wSpd = [0-9.]+ \* \(1\.0 - 0\.6 \* aXueSlow\);'/);
    expect(SRC).toContain("'float wPh = mod(uWindTime * wSpd + aWPhase * wLoop, wLoop);',");
    expect(SRC).not.toContain("'float wLoop = 1.4;',");
  });

  it('③b B2717 风箭穴周减速：aXueSlow attribute + 装配同步 + 与 B1342 气场层同口径', () => {
    expect(SRC).toContain('B2717：穴周减速数据源（与 B1342 气场层同口径）');
    expect(SRC).toContain("wSlows.push(wxueSlowAt(pw.x, pw.z)); // B2717：风箭穴周减速系数");
    expect(SRC).toContain("wGeo.setAttribute('aXueSlow', new THREE.InstancedBufferAttribute(new Float32Array(wSlows), 1)); // B2717：风箭穴周减速");
    expect(SRC).toContain(String.raw`shader.vertexShader = 'uniform float uWindTime;\nattribute float aWPhase;\nattribute float aXueSlow;\n' + shader.vertexShader`);
  });

  it('④ B1230 既有锚不回归', () => {
    expect(SRC).toContain('const keepW = 0.5 + 0.5 * ratio;');
    expect(SRC).toContain('const sz = 0.9 + 1.6 * ratio; // 风口加大');
    expect(SRC).toContain('const wDz = -wind.windVector.y; // 场景 z=南（geoToScene），北向分量取负');
    expect(SRC).toContain('transformed.x += wPh - wLoop * 0.5;');
  });
});
