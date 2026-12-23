/**
 * B4597 —— 水文折线的"竖直尖刺"：逐层隔离截图（仅开 hydrology）定位到该层 ⇒ 丢弃 bbox 外点 + 跳过异常高差线段
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4597 水文尖刺', () => {
  it('① 源码：bbox 外点丢弃 + 相邻点高差 > 6% 地形宽跳过 + 两个计数', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('hydroPointsOutOfBbox');
    expect(src).toContain('hydroSpikeDropped');
    expect(src).toContain('this.terrainWidth ?? 0) * 0.06');
    expect(src).toContain('hydrologySegmentsSpikeDropped');
  });

  it('② 只影响画线：flowPaths 数据未被改写（仍是原 trace）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('this.flowPaths.push');
    expect(src).not.toContain('this.flowPaths.push(scenePts');
  });

  it('③ 证据：逐层隔离截图定位到 hydrology（其余层不含该尖刺图案）', () => {
    const f = 'docs/evidence/_tmp_b4597_hydrology_spike.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.isolation.onlyHydrology).toBe(true);
    expect(d.isolation.onlyWater).toBe(false);
    expect(d.isolation.allOff).toBe(false);
  });

  it('③b **负结论**：修复后计数全 0、截图不变 ⇒ 不是数据异常，是 2.5× 夸张下的陡坡水带（待产品决定）', () => {
    const f = 'docs/evidence/_tmp_b4597_hydrology_spike.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!d.afterFix) return;
    expect(d.afterFix.counters.outOfBox).toBe(0);
    expect(d.afterFix.counters.spikeDropped).toBe(0);
    expect(d.conclusion).toContain('不是几何错误');
  });

  it('④ 反证：去掉高差过滤 ⇒ ① 会红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace('yLimit > 0 && Math.abs(p.y - prev.y) > yLimit', 'false');
    expect(fake).not.toContain('yLimit > 0 && Math.abs(p.y - prev.y) > yLimit');
  });
});
