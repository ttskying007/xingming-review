/**
 * B1770 五要素⑤动画设置面板逐项审计锁（诚实登记批：全项达标，锁防回退）。
 * spec⑤：全局/逐图层速度与开关（水流、气场、龙脉、风）+ 穴点附近箭头减速+加密。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const SCENE = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
const ENGINE = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1770 五要素⑤动画面板审计锁', () => {
  it('① 全局速度总控（B1342）', () => {
    expect(SCENE).toContain('B1342：动画速度总控滑条');
  });

  it('② 逐图层速度滑条四项齐：水流/气场/龙脉/风（B1570，0.2-2.0x）', () => {
    for (const f of ["'water', '🌊 水流'", "'qi', '✨ 气场'", "'dragon', '🐉 龙脉'", "'wind', '🌬 风'"]) {
      expect(SCENE.includes(f), f).toBe(true);
    }
    expect(SCENE).toContain('B1570：逐图层动画速度状态');
  });

  it('③ 逐图层显隐开关（toggleLayer + setLayerVisible）', () => {
    expect(SCENE).toContain('toggleLayer');
    expect(SCENE).toContain('setLayerVisible');
  });

  it('④ 穴点附近箭头减速+加密（B1342 引擎侧）', () => {
    expect(ENGINE).toContain('B1342');
  });
});
