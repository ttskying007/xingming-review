import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateCFDData } from '../../src/components/visualizations/CFDOverlay.tsx';

/**
 * B3320 — CFD 数值不变量锁（门店 3D 效果图风/光场）
 *
 * B3319 实机确认「3D 效果图 + CFD」渲染在位，但只到渲染级。本批对 `generateCFDData` 做
 * **数值级**约束（不发明新物理，只锁既有实现的确定性不变量）：
 *  ① 确定性：同输入两次调用深相等；
 *  ② 无 NaN/Infinity（点坐标/速度/lux/maxLux）；
 *  ③ 流线点必在户型边界内；速度 ∈ [0.15, 1]，且可由 `0.96^d` 复原出整数格距 d
 *     （= BFS 步数衰减口径，与 qi_flow_physics 同源）；
 *  ④ 流线起点必来自气口（门窗中心 ±2 格内）——「气从气口入」；
 *  ⑤ `maxVelocity` 为**归一化基准常量 1**（非实际最大流线速度，锁定现状防误读）；
 *  ⑥ 光场：格数 = gridRows×gridCols；maxLux>0；强窗所在格 lux ≥ 0.5×maxLux；无窗时虚拟源兜底；
 *  ⑦ 主风向：坐子向午 → 0°、坐午向子 → 180°（dirMap 口径）。
 */

const plan = {
  id: 'p', name: 'test', dimensions: { width: 10, height: 15 }, orientation: 180,
  walls: [
    { id: 'n', x1: 0, y1: 0, x2: 10, y2: 0, thickness: 0.24 },
    { id: 'e', x1: 10, y1: 0, x2: 10, y2: 15, thickness: 0.24 },
    { id: 's', x1: 10, y1: 15, x2: 0, y2: 15, thickness: 0.24 },
    { id: 'w', x1: 0, y1: 15, x2: 0, y2: 0, thickness: 0.24 },
  ],
  rooms: [
    { id: 'main', name: '主营区', x: 0, y: 0, width: 10, height: 7, type: 'hall' },
    { id: 'back', name: '后仓', x: 0, y: 7, width: 10, height: 8, type: 'storage' },
  ],
  doors: [{ x: 3.8, y: 0, width: 2.4, height: 0.3, direction: 'south', isMain: true }],
  windows: [{ id: 'w1', x: 0.8, y: 0, width: 1.6, height: 0.3 }],
} as never;

const finite = (n: number) => Number.isFinite(n);

describe('B3320 CFD 数值不变量', () => {
  const d = generateCFDData(plan, '子', '午', 34.3) as never as {
    wind: { streamlines: { points: { x: number; y: number }[]; velocity: number }[]; maxVelocity: number; actualMaxVelocity: number; direction: number };
    light: { cells: { x?: number; y?: number; lux: number }[]; maxLux: number; gridRows: number; gridCols: number };
  };

  it('锁1：确定性——同输入两次调用深相等', () => {
    const a = generateCFDData(plan, '子', '午', 34.3);
    const b = generateCFDData(plan, '子', '午', 34.3);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('锁2：无 NaN/Infinity（点/速度/lux/maxLux），且流线非空', () => {
    expect(d.wind.streamlines.length).toBeGreaterThan(0);
    for (const s of d.wind.streamlines) {
      expect(finite(s.velocity)).toBe(true);
      for (const p of s.points) {
        expect(finite(p.x)).toBe(true);
        expect(finite(p.y)).toBe(true);
      }
    }
    for (const c of d.light.cells) expect(finite(c.lux)).toBe(true);
    expect(finite(d.light.maxLux)).toBe(true);
  });

  it('锁3：流线点在户型内；速度∈[0.15,1] 且可复原整数格距（0.96^d）', () => {
    const W = 10, H = 15;
    for (const s of d.wind.streamlines) {
      expect(s.velocity).toBeGreaterThanOrEqual(0.15);
      expect(s.velocity).toBeLessThanOrEqual(1);
      const steps = Math.log(s.velocity) / Math.log(0.96);
      if (s.velocity > 0.1501) {
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(0.02);
      }
      for (const p of s.points) {
        expect(p.x).toBeGreaterThanOrEqual(-1e-9);
        expect(p.x).toBeLessThanOrEqual(W + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(-1e-9);
        expect(p.y).toBeLessThanOrEqual(H + 1e-9);
      }
    }
  });

  it('锁4：气从气口入——每条流线起点在门窗中心 ±2 格内', () => {
    const cell = Math.max(Math.min(10, 15) / 48, 1e-6);
    const inlets = [
      { x: 3.8 + 2.4 / 2, y: 0 + 0.3 / 2 },
      { x: 0.8 + 1.6 / 2, y: 0 + 0.3 / 2 },
    ];
    for (const s of d.wind.streamlines) {
      const p0 = s.points[0];
      const near = inlets.some((i) => Math.hypot(p0.x - i.x, p0.y - i.y) <= 2.5 * cell + 1e-6);
      expect(near).toBe(true);
    }
  });

  it('锁5：maxVelocity=归一化基准1；actualMaxVelocity=实测峰值（B3321）', () => {
    expect(d.wind.maxVelocity).toBe(1);
    const actualMax = Math.max(...d.wind.streamlines.map((s) => s.velocity));
    expect(actualMax).toBeLessThanOrEqual(1);
    // B3321：实测峰值透出（三位小数），不再让 UI 把归一化基准当峰值
    expect(d.wind.actualMaxVelocity).toBeCloseTo(actualMax, 3);
    expect(d.wind.actualMaxVelocity).toBeGreaterThan(0);
    expect(d.wind.actualMaxVelocity).toBeLessThanOrEqual(1);
  });

  it('锁5b：图例展示实测峰值（B3321 UI 出口锚）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('actualMaxVelocity');
    expect(src).toContain('峰值 ${av.toFixed(2)} · 色标归一 1.00');
  });

  it('锁6：光场格数与强度——maxLux>0；强窗所在格 ≥0.5×maxLux；无窗兜底仍产出', () => {
    expect(d.light.cells.length).toBe(d.light.gridRows * d.light.gridCols);
    expect(d.light.maxLux).toBeGreaterThan(0);
    // 强窗（strength 1000）中心附近格
    const wx = 0.8 + 1.6 / 2, wy = 0.3 / 2;
    const cellW = 10 / d.light.gridCols, cellH = 15 / d.light.gridRows;
    const col = Math.min(d.light.gridCols - 1, Math.max(0, Math.floor(wx / cellW)));
    const row = Math.min(d.light.gridRows - 1, Math.max(0, Math.floor(wy / cellH)));
    const cell = d.light.cells[row * d.light.gridCols + col] as { lux: number };
    expect(cell.lux).toBeGreaterThanOrEqual(0.5 * d.light.maxLux);
    // 无窗兜底：虚拟窗源仍产出光场
    const noWin = { ...(plan as Record<string, unknown>), windows: [] } as never;
    const d2 = generateCFDData(noWin, '子', '午', 34.3) as { light: { maxLux: number } };
    expect(d2.light.maxLux).toBeGreaterThan(0);
  });

  it('锁7：主风向随朝向——坐子向午=0°、坐午向子=180°', () => {
    const a = generateCFDData(plan, '子', '午', 34.3) as { wind: { direction: number } };
    const b = generateCFDData(plan, '午', '子', 34.3) as { wind: { direction: number } };
    expect(Math.round(a.wind.direction)).toBe(0);
    expect(Math.round(b.wind.direction)).toBe(180);
  });
});
