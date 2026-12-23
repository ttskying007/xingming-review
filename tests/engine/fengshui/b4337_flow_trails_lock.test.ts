/**
 * B4337 —— **nullschool 式流动尾迹**（用户：风场没方向/流动性、箭头不好看、叠加物太多看不到卫星贴图）
 *
 * 参考 <https://earth.nullschool.net>：粒子沿矢量场**对流** → 画成**短尾迹**（上一位置 ← 当前位置），
 * 低透明度叠加、按速度着色；底图始终可见，方向与流速靠"运动 + 尾迹"表达，而不是静态几何。
 *
 * 本批：新增 `flowTrails` 层（水流沿 D8 汇流、风场沿统一风向 × 地形 speedRatio），**每条尾迹一个线段**，
 * 全部装进一个 `LineSegments`（1 draw call）；启用时**隐藏静态 `windField` / `qiArrows`**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createFlowTrails, stepFlowTrails } from '../../../src/engine/fengshui/yin/flow_trails.ts';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B4337 流动尾迹（纯数学层）', () => {
  const mk = () => createFlowTrails({ count: 4, width: 10, height: 10, speedCellsPerSec: 10, maxAgeSec: 5, rand: () => 0.5 });

  it('① 沿方向推进：单位方向 × base × 速度倍率', () => {
    const s = mk();
    s.xs.fill(5); s.ys.fill(5); s.age.fill(0);
    stepFlowTrails(s, { dtSec: 0.1, width: 10, height: 10, dirAt: () => ({ x: 1, y: 0 }) });
    expect(s.xs[0]).toBeCloseTo(6, 5);          // 10 cells/s × 0.1s = 1 格
    expect(s.ys[0]).toBeCloseTo(5, 5);
    expect(s.px[0]).toBeCloseTo(5, 5);          // 尾迹起点 = 上一位置
  });

  it('② 速度倍率生效（地形加速/风影）', () => {
    const s = mk();
    s.xs.fill(5); s.ys.fill(5); s.age.fill(0);
    stepFlowTrails(s, { dtSec: 0.1, width: 10, height: 10, dirAt: () => ({ x: 1, y: 0 }), speedAt: () => 2 });
    expect(s.xs[0]).toBeCloseTo(7, 5);
  });

  it('③ 无流向 / 越界 / 超龄 ⇒ 重生（并返回重生数）', () => {
    const s = mk();
    s.xs.fill(5); s.ys.fill(5); s.age.fill(0);
    const noDir = stepFlowTrails(s, { dtSec: 0.1, width: 10, height: 10, dirAt: () => null, respawnAt: (i) => [i, i] });
    expect(noDir).toBe(4);
    expect(s.xs[0]).toBe(0);

    s.xs.fill(9.9); s.ys.fill(5); s.age.fill(0);
    const out = stepFlowTrails(s, { dtSec: 0.1, width: 10, height: 10, dirAt: () => ({ x: 1, y: 0 }), respawnAt: () => [1, 1] });
    expect(out).toBe(4);

    s.xs.fill(5); s.ys.fill(5); s.age.fill(999);
    const aged = stepFlowTrails(s, { dtSec: 0.1, width: 10, height: 10, dirAt: () => ({ x: 1, y: 0 }), respawnAt: () => [2, 2] });
    expect(aged).toBe(4);
  });

  it('④ 反证：若方向为 0 向量（未归一化），推进量会塌成 0 —— 引擎侧必须归一化', () => {
    const s = mk();
    s.xs.fill(5); s.ys.fill(5); s.age.fill(0);
    stepFlowTrails(s, { dtSec: 0.1, width: 10, height: 10, dirAt: () => ({ x: 0, y: 0 }) });
    expect(s.xs[0]).toBe(5);
    expect(ENGINE).toContain('const len = Math.hypot(dc, dr) || 1;');
  });
});

describe('B4337 引擎接线与减负', () => {
  it('⑤ 新层 + 每帧推进 + 1 draw call（LineSegments）', () => {
    expect(ENGINE).toContain("'flowTrails'");
    expect(ENGINE).toContain('this.safeBuild(\'flowTrails\'');
    expect(ENGINE).toContain('this.updateFlowTrails(now)');
    expect(ENGINE).toContain('new THREE.LineSegments(geo, mat)');
    expect(ENGINE).toContain("type: 'flow_trail_lines'");
  });

  it('⑥ 启用尾迹时隐藏静态风场/箭头（用户"看不到卫星贴图"的直接原因）', () => {
    expect(ENGINE).toContain('hideStaticFlow');
    expect(ENGINE).toContain("const wf = this.layers.get('windField');");
    expect(ENGINE).toContain("const qa = this.layers.get('qiArrows');");
    expect(ENGINE).toContain('windFieldHidden = 1');
    expect(ENGINE).toContain('qiArrowsHidden = 1');
  });

  it('⑦ 默认开启（前端层可见性表里有 flowTrails: true）', () => {
    expect(SCENE).toContain('flowTrails: true');
  });
});

describe('B4337b 静态层默认关（否则 React 同步可见性会把引擎侧的隐藏重新打开）', () => {
  it('⑧ 前端默认 windField/qiArrows = false（首版引擎侧隐藏被默认 true 覆盖，真机仍铺满箭头）', () => {
    const SCENE2 = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    expect(SCENE2).toContain('windField: false,');
    expect(SCENE2).toContain('qiArrows: false,');
  });
});
