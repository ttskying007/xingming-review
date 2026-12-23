/**
 * B5645（审计 GPU-04）—— 画质档不得覆盖用户开关（气粒子）。
 *
 * 原 `applyQualityLevel()`：`qiGroup.visible = level > 0`
 *   - 用户关掉粒子 → 降档再升档 ⇒ 被 `level > 0` 重新打开
 *   - 在 L0 档点"开启" ⇒ 立刻被 `level > 0` 关掉（看起来点了没反应）
 * 修复口径：**有效可见 = 用户请求 && 画质允许**；`getLayerVisible` 读用户请求，
 * 这样 UI 开关不会跟着自动降质抖动。
 *
 * 3D 引擎依赖 WebGL，jsdom 无法构造 ⇒ 用原型 + 手搓最小状态（仓库既有范式）。
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

// tests/engine 默认 node 环境：applyQualityLevel 读 window.devicePixelRatio ⇒ 这里补最小桩
const g = globalThis as unknown as { window?: unknown };
const hadWindow = typeof g.window !== 'undefined';
beforeAll(() => {
  if (!hadWindow) g.window = { devicePixelRatio: 2 };
});
afterAll(() => {
  if (!hadWindow) delete g.window;
});

type AnyEngine = Record<string, any>;

function makeEngine(qualityLevel: number, qiVisible = true): AnyEngine {
  const qiGroup = { visible: qiVisible };
  const layers = new Map<string, any>([['qiParticles', qiGroup]]);
  const eng: AnyEngine = Object.create(YinTerrain3DEngine.prototype);
  eng.qualityLevel = qualityLevel;
  eng.qiUserRequested = true;
  eng.layers = layers;
  eng.renderer = { shadowMap: { enabled: false }, setPixelRatio: vi.fn() };
  eng.scene = { traverse: vi.fn() };
  eng.config = { highQuality: false };
  eng.invalidate = vi.fn();
  return eng;
}

describe('B5645 GPU-04 · 质量档 vs 用户开关', () => {
  it('用户关粒子后，降档→升档不会把它重新打开', () => {
    const eng = makeEngine(2);
    (eng as any).setLayerVisible('qiParticles', false);
    expect(eng.layers.get('qiParticles').visible).toBe(false);

    eng.qualityLevel = 1;
    (eng as any).applyQualityLevel();          // 降档
    eng.qualityLevel = 2;
    (eng as any).applyQualityLevel();          // 升档

    expect(eng.layers.get('qiParticles').visible).toBe(false);
    expect((eng as any).getLayerVisible('qiParticles')).toBe(false);
  });

  it('L0 档点"开启"⇒ 记录用户意图但不强行显示；升档后自动生效', () => {
    const eng = makeEngine(0);
    eng.layers.get('qiParticles').visible = false;
    (eng as any).setLayerVisible('qiParticles', true);
    // L0：画质不允许 ⇒ 实际仍隐藏
    expect(eng.layers.get('qiParticles').visible).toBe(false);
    // 但用户意图被记住（UI 开关不会弹回去）
    expect((eng as any).getLayerVisible('qiParticles')).toBe(true);

    eng.qualityLevel = 2;
    (eng as any).applyQualityLevel();
    expect(eng.layers.get('qiParticles').visible).toBe(true);
  });

  it('用户开着时：L0 隐藏、L1/L2 恢复（原行为保留）', () => {
    const eng = makeEngine(2);
    eng.qualityLevel = 0;
    (eng as any).applyQualityLevel();
    expect(eng.layers.get('qiParticles').visible).toBe(false);
    eng.qualityLevel = 1;
    (eng as any).applyQualityLevel();
    expect(eng.layers.get('qiParticles').visible).toBe(true);
  });

  it('非粒子图层不受质量档影响（只改粒子这一处）', () => {
    const eng = makeEngine(2);
    eng.layers.set('hydrology', { visible: true });
    eng.qualityLevel = 0;
    (eng as any).applyQualityLevel();
    expect(eng.layers.get('hydrology').visible).toBe(true);
  });
});
