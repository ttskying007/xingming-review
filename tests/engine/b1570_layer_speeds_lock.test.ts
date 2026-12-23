/**
 * B1570 逐图层动画速度锁（规格⑤：全局/逐图层速度与开关）
 *
 * 引擎：layerSpeeds config（water/qi/wind/dragon，钳 0.1~3）→ 四独立时钟（qiClock/windClock/dragonClock/waterClock）
 *       → 气场/风场/龙脉 shader uniform 与水粒子各别消费（与全局 flowSpeedScale 叠乘）。
 * UI：⚙逐层 折叠面板 4 滑条，运行时直调引擎倍率（免重建）；重建时经 config.layerSpeeds 保持用户设定。
 * 既有穴周减速（aXueSlow，b1342 锁）不受影响。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ENGINE = readFileSync(
  resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);
const SCENE = readFileSync(
  resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'),
  'utf-8',
);

describe('B1570 逐图层动画速度锁', () => {
  it('引擎：layerSpeeds 配置 + 四倍率字段钳位归一化（0.1~3）', () => {
    expect(ENGINE).toContain('layerSpeeds?: { water?: number; qi?: number; wind?: number; dragon?: number }');
    expect(ENGINE).toContain('layerSpeedWater = 1');
    expect(ENGINE).toContain('layerSpeedQi = 1');
    expect(ENGINE).toContain('layerSpeedWind = 1');
    expect(ENGINE).toContain('layerSpeedDragon = 1');
    expect(ENGINE).toContain('Math.max(0.1, Math.min(3, v ?? 1))');
  });

  it('引擎：四独立时钟按各倍率推进（规格⑤互不牵连）', () => {
    expect(ENGINE).toContain('this.qiClock += dtAnim * (this.layerSpeedQi || 1)');
    expect(ENGINE).toContain('this.windClock += dtAnim * (this.layerSpeedWind || 1)');
    expect(ENGINE).toContain('this.dragonClock += dtAnim * (this.layerSpeedDragon || 1)');
    expect(ENGINE).toContain('this.waterClock += dtAnim * (this.layerSpeedWater || 1)');
  });

  it('引擎：气场/风场/龙脉 uniform 消费独立时钟；水粒子叠乘水流层倍率', () => {
    expect(ENGINE).toContain('this.qiArrowTime.value = this.qiClock');
    expect(ENGINE).toContain('this.windArrowTime.value = this.windClock');
    expect(ENGINE).toContain('this.veinFlowUniform.value = this.dragonClock');
    expect(ENGINE.split('* (this.layerSpeedWater || 1)').length - 1).toBeGreaterThanOrEqual(3); // 2 粒子 + 1 时钟
  });

  it('UI：⚙逐层折叠面板（水流/气场/龙脉/风 4 滑条，运行时直调引擎）', () => {
    expect(SCENE).toContain('逐图层动画速度');
    expect(SCENE).toContain("'water', '🌊 水流', 'layerSpeedWater'");
    expect(SCENE).toContain("'wind', '🌬 风', 'layerSpeedWind'");
    expect(SCENE).toContain('engineRef.current as unknown as Record<string, number>)[engineField] = v');
  });

  it('UI：重建链保持逐图层设定（config.layerSpeeds）', () => {
    expect(SCENE).toContain('layerSpeeds: layerSpeedsRef.current');
  });
});
