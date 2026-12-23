/**
 * B5665（复审 §07）—— 三套互斥预设 + 「合成方向」标注。
 *
 * 口径：预设只改图层显隐；向量演示里的白箭头是合成方向，**不参与评分**；
 * 用户手动改任意层后应转为「自定义」，不再声称仍处于某预设。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  resolvePresetLayers,
  PRESET_LABEL,
} from '../../src/components/visualizations/YinTerrain3DScene.tsx';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

describe('B5665 · 预设定义', () => {
  it('四套预设齐备（default + 地形核验/向量演示/卫星查证）', () => {
    expect(Object.keys(PRESET_LABEL).sort()).toEqual(['default', 'satelliteCheck', 'terrainCheck', 'vectorDemo']);
  });

  it('向量演示：白箭头开、尾迹/热力/雨幕/风场关（避免互相遮挡）', () => {
    const v = resolvePresetLayers('vectorDemo');
    expect(v.qiArrows).toBe(true);
    expect(v.flowTrails).toBe(false);
    expect(v.xueHeatmap).toBe(false);
    expect(v.rain).toBe(false);
    expect(v.windField).toBe(false);
    expect(v.terrain).toBe(true);
    expect(v.water).toBe(true);
  });

  it('地形核验：无合成向量、无装饰层，但保留地形/龙脉/水系', () => {
    const v = resolvePresetLayers('terrainCheck');
    expect(v.qiArrows).toBe(false);
    expect(v.flowTrails).toBe(false);
    expect(v.roads).toBe(false);
    expect(v.terrain).toBe(true);
    expect(v.dragonVeins).toBe(true);
    expect(v.water).toBe(true);
  });

  it('卫星查证：尾迹开、箭头关', () => {
    const v = resolvePresetLayers('satelliteCheck');
    expect(v.flowTrails).toBe(true);
    expect(v.qiArrows).toBe(false);
  });

  it('默认 = 默认可见性（与 DEFAULT 同源）', () => {
    const d = resolvePresetLayers('default');
    expect(d.qiArrows).toBe(false);
    expect(d.flowTrails).toBe(true);
    expect(d.dragonVeins).toBe(true);
  });
});

describe('B5665 · 接线锁', () => {
  it('预设按钮用纯函数写入（不绕过状态）', () => {
    expect(SCENE).toContain('setLayerVisibility({ ...resolvePresetLayers(p) }');
    expect(SCENE).toContain('data-testid={`yin3d-preset-${p}`}');
  });

  it('手动改层转「自定义」', () => {
    expect(SCENE).toContain("setLayerPreset('custom')");
  });

  it('向量演示明确标注「合成方向/不参与评分」', () => {
    expect(SCENE).toContain('箭头为合成方向示意，不参与评分');
    expect(SCENE).toContain('气场流动(白箭头·合成示意)');
    expect(SCENE).toContain("title={p === 'vectorDemo' ? '白箭头=合成方向（示意），不参与评分'");
  });
});
