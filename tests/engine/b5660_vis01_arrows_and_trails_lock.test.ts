/**
 * B5660（复审 VIS-01 / PERF-01）—— 用户操作不被重建吞掉；隐藏层不取流场。
 *
 * VIS-01：手动打开白箭头（qiArrows）后，`buildFlowTrails` 的 hideStatic 会在下次重建时再次隐藏。
 * PERF-01：尾迹不可见时仍调用 `hydroFlowFieldFor`（`computeFlowDirectionField`）。
 * 3D 引擎依赖 WebGL ⇒ 用原型 + 最小状态（仓库既有范式，同 b5645_yin3d）。
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

const g = globalThis as unknown as { window?: unknown };
const hadWindow = typeof g.window !== 'undefined';
beforeAll(() => { if (!hadWindow) g.window = { devicePixelRatio: 2 }; });
afterAll(() => { if (!hadWindow) delete g.window; });

type AnyEngine = Record<string, any>;

function makeEngine(layers: Record<string, boolean>): AnyEngine {
  const map = new Map<string, any>();
  for (const [k, v] of Object.entries(layers)) map.set(k, { visible: v });
  const eng: AnyEngine = Object.create(YinTerrain3DEngine.prototype);
  eng.layers = map;
  eng._layerCounters = {};
  eng.flowTrails = [];
  eng.qiArrowsUserRequested = null;
  eng.windFieldUserRequested = null;
  eng.config = { hideStaticFlow: true, dem: null, flowTrails: true };
  eng.invalidate = vi.fn();
  eng.hydroFlowFieldFor = vi.fn(() => ({ dirs: new Float32Array(0) }));
  return eng;
}

describe('B5660 · VIS-01：显式开启的层不被重建隐藏', () => {
  it('默认（从未手动操作）⇒ 仍按旧行为隐藏箭头/风场', () => {
    const eng = makeEngine({ qiArrows: true, windField: true, flowTrails: true });
    (eng as any).applyHideStaticFlow();
    expect(eng.layers.get('qiArrows').visible).toBe(false);
    expect(eng.layers.get('windField').visible).toBe(false);
  });

  it('用户显式开启箭头 ⇒ 重建后仍可见（复审 VIS-01 的主症状）', () => {
    const eng = makeEngine({ qiArrows: false, windField: true, flowTrails: true });
    (eng as any).setLayerVisible('qiArrows', true);
    expect(eng.layers.get('qiArrows').visible).toBe(true);
    (eng as any).applyHideStaticFlow();
    expect(eng.layers.get('qiArrows').visible).toBe(true);
    expect(eng.layerCounters.qiArrowsHidden ?? 0).toBe(0);
  });

  it('用户显式开启风场 ⇒ 同样保留', () => {
    const eng = makeEngine({ qiArrows: true, windField: false, flowTrails: true });
    (eng as any).setLayerVisible('windField', true);
    (eng as any).applyHideStaticFlow();
    expect(eng.layers.get('windField').visible).toBe(true);
  });

  it('用户显式关闭 ⇒ 不会被"自动隐藏"之外的东西又打开', () => {
    const eng = makeEngine({ qiArrows: true, flowTrails: true });
    (eng as any).setLayerVisible('qiArrows', false);
    (eng as any).applyHideStaticFlow();
    expect(eng.layers.get('qiArrows').visible).toBe(false);
  });
});

describe('B5660 · PERF-01：隐藏的尾迹不取流场', () => {
  it('flowTrails 不可见 ⇒ buildFlowTrails 直接返回，0 次流场计算', () => {
    const eng = makeEngine({ flowTrails: false, windField: true });
    (eng as any).buildFlowTrails();
    expect(eng.hydroFlowFieldFor).not.toHaveBeenCalled();
    expect(eng.flowTrails.length).toBe(0);
  });

  it('updateFlowTrails 在层隐藏时提前返回（不取流场、不推进）', () => {
    const eng = makeEngine({ flowTrails: false });
    eng.flowTrails = [{ key: 'water', state: { xs: new Float32Array([0]) }, lines: {}, pos: new Float32Array(6), col: new Float32Array(6), speedAt: null }];
    (eng as any).updateFlowTrails(1000);
    expect(eng.hydroFlowFieldFor).not.toHaveBeenCalled();
  });

  it('显式打开尾迹且无已建对象 ⇒ setLayerVisible 触发补建（有 dem 时）', () => {
    const eng = makeEngine({ flowTrails: false });
    const spy = vi.fn();
    eng.buildFlowTrails = spy;
    eng.config.dem = { data: new Float32Array(4), width: 2, height: 2 };
    (eng as any).setLayerVisible('flowTrails', true);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
