/**
 * B1760 阴宅 3D 五要素实机复验锁：
 * UI 锚（动画面板/逐层四滑条源码在库）+ 复验报告与截图产物在盘。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1760 五要素实机复验锁', () => {
  it('⑤动画面板 UI 锚：⚡动画总控 + ⚙逐层（水流/气场/龙脉/风）源码在库', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const kw of ['⚡动画', '⚙ 逐层', 'layerSpeedWater', 'layerSpeedQi', 'layerSpeedDragon', 'layerSpeedWind', 'flowSpeedScale', 'animSpeed']) {
      expect(src).toContain(kw);
    }
  });

  it('3d-dragon 视图与 fullDemData 链锚', () => {
    const mv = readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf-8');
    expect(mv).toContain("viewMode === '3d-dragon' && fullDemData");
    const ua = readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf-8');
    expect(ua).toContain('setFullDemData');
  });

  it('复验报告与截图产物在盘', () => {
    expect(existsSync('docs/阴宅3D五要素实机复验_B1760_20261009.md')).toBe(true);
    for (const f of ['docs/b1760_step2_loaded.png', 'docs/b1760_step4_xunlong.png', 'docs/b1760_step5_animpanel.png']) {
      expect(existsSync(f), f).toBe(true);
    }
  });
});
