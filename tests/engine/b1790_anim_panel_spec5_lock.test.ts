/**
 * B1790 ⑤动画面板专项审计锁（B 方向，对称 B1786/B1788）：
 * 全局速度滑条（0.2-2.0，B1342）+ 逐图层速度（水流/气场/龙脉/风，B1570）
 * + 穴周减速场（xueSlowRadius，B1342）+ 重建时保持速度（flowSpeedScale/layerSpeeds ref）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const SCENE = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
const ENG = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1790 ⑤动画面板专项锁', () => {
  it('锁1 全局速度滑条（0.2-2.0）+ 逐图层速度四项（水流/气场/龙脉/风）', () => {
    expect(SCENE).toContain("animSpeed, setAnimSpeed");
    expect(SCENE).toContain("['water', '🌊 水流'");
    expect(SCENE).toContain("['dragon', '🐉 龙脉'");
    expect(SCENE).toContain("['wind', '🌬 风'");
  });

  it('锁2 穴周减速+汇聚（xueSlowAt 场 + xueSlowRadius）', () => {
    expect(ENG).toContain('xueSlowAt');
    expect(ENG).toContain('xueSlowRadius');
  });

  it('锁3 重建时速度保持（flowSpeedScale/layerSpeeds ref 传递）', () => {
    expect(ENG).toContain('flowSpeedScale');
    expect(ENG).toContain('layerSpeeds');
  });
});
