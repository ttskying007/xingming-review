import { describe, it, expect } from 'vitest';
import { inletToEmitter, presetInletsFromFloorPlan } from '../../src/engine/fengshui/qi_simulation/qi_simulation';
import type { QiInlet } from '../../src/engine/fengshui/qi_simulation/types';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

describe('QiInlet 门窗体积流（批4）', () => {
  it('大窗（sizePx 大）→ 发射宽度/速度提升', () => {
    const small: QiInlet = { id: 's', x: 100, y: 100, direction: 0, diffusionAngle: 30, speed: 0.5, energy: 0.5, halfLife: 4, isOutlet: false, source: 'window', enabled: true, sizePx: { width: 80, height: 80 } };
    const big: QiInlet = { id: 'b', x: 100, y: 100, direction: 0, diffusionAngle: 30, speed: 0.5, energy: 0.5, halfLife: 4, isOutlet: false, source: 'window', enabled: true, sizePx: { width: 200, height: 200 } };
    const eSmall = inletToEmitter(small, 10, 50, 50);
    const eBig = inletToEmitter(big, 10, 50, 50);
    expect(eBig.width).toBeGreaterThan(eSmall.width);
    expect(eBig.speed).toBeGreaterThanOrEqual(eSmall.speed);
  });

  it('门窗预置带尺寸（门 90×210、窗 120×120）', () => {
    const floorPlan = {
      dimensions: { width: 500, height: 400 },
      doors: [{ x: 50, y: 100, width: 90, height: 210, direction: 'north', isMain: true }],
      windows: [{ id: 'w1', x: 300, y: 50, width: 120, height: 120 }],
    } as unknown as FloorPlan;
    const inlets = presetInletsFromFloorPlan(floorPlan);
    expect(inlets.length).toBe(2);
    const door = inlets.find(i => i.source === 'door');
    const win = inlets.find(i => i.source === 'window');
    expect(door?.sizePx).toEqual({ width: 90, height: 210 });
    expect(win?.sizePx).toEqual({ width: 120, height: 120 });
  });

  it('无尺寸时回退默认（sizeFactor=1）', () => {
    const plain: QiInlet = { id: 'p', x: 50, y: 50, direction: 0, diffusionAngle: 30, speed: 0.5, energy: 0.5, halfLife: 4 };
    const e = inletToEmitter(plain, 10, 50, 50);
    expect(e.width).toBe(5); // 2 + 0.5*6 = 5（sizeFactor=1）
    // 无尺寸时速度基准提升 1.3 倍（默认中等开口），0.5 → 0.65
    expect(e.speed).toBeCloseTo(0.65, 5);
  });
});
