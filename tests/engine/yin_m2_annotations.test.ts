/**
 * M2-T2.3 形家要素标注 + 图层同步注册测试：
 * - buildXingjiaAnnotations：XingjiaElement[] → MapAnnotation[]（spec §6.1：
 *   R6 统一标注管线 renderAnnotationsLeaflet，minZoom 显隐——峰 ≥14、穴星 ≥15）
 * - layer_sync '形家' ↔ 'xingjia' 双向注册（四视图同步）
 */
import { describe, it, expect } from 'vitest';
import { buildXingjiaAnnotations } from '../../src/engine/fengshui/yin/xingjia_annotations';
import type { XingjiaElement } from '../../src/engine/fengshui/yin/xingjia_types';
import {
  LAYER_MAP_ZH_TO_EN,
  LAYER_MAP_EN_TO_ZH,
  toYinLayerState,
  getDefaultLayers,
} from '../../src/engine/fengshui/yin/layer_sync';

// ── 测试要素构造辅助 ──
function el(partial: Partial<XingjiaElement> & { type: XingjiaElement['type'] }): XingjiaElement {
  return {
    id: `el-${Math.random().toString(36).slice(2, 8)}`,
    label: '测试要素',
    score: 60,
    metrics: {},
    tokens: [],
    ...partial,
  };
}

describe('M2-T2.3 buildXingjiaAnnotations 标注生成', () => {
  it('空输入 → 空数组', () => {
    expect(buildXingjiaAnnotations([])).toEqual([]);
  });

  it('peak → physical 类别 + minZoom 14 + point 几何', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'peak', label: '尖峰', geometry: { lat: 30.1, lng: 120.2 } }),
    ]);
    expect(annos).toHaveLength(1);
    expect(annos[0].category).toBe('physical');
    expect(annos[0].minZoom).toBe(14);
    expect(annos[0].geometry).toEqual({ kind: 'point', position: [30.1, 120.2] });
    expect(annos[0].label).toBe('尖峰');
  });

  it('peak 带 radiusKm → circle 几何（半径换算为米）', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'peak', geometry: { lat: 30.1, lng: 120.2, radiusKm: 0.5 } }),
    ]);
    expect(annos[0].geometry).toEqual({ kind: 'circle', center: [30.1, 120.2], radiusMeters: 500 });
  });

  it('xue → luantou 类别 + minZoom 15', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'xue', label: '乳穴', geometry: { lat: 30.1, lng: 120.2 } }),
    ]);
    expect(annos[0].category).toBe('luantou');
    expect(annos[0].minZoom).toBe(15);
  });

  it('vein / water / mountain_shape 类别映射且无 minZoom 钳制', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'vein', label: '来龙', geometry: { lat: 30.1, lng: 120.2 } }),
      el({ type: 'water', label: '玉带水', geometry: { lat: 30.1, lng: 120.2 } }),
      el({ type: 'mountain_shape', label: '金星', geometry: { lat: 30.1, lng: 120.2 } }),
    ]);
    expect(annos.map(a => a.category)).toEqual(['dragon', 'water', 'luantou']);
    expect(annos.every(a => a.minZoom === undefined)).toBe(true);
  });

  it('无 geometry 元素被跳过（降级安全）', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'peak', geometry: { lat: 30.1, lng: 120.2 } }),
      el({ type: 'xue' }), // 无 geometry
    ]);
    expect(annos).toHaveLength(1);
  });

  it('detail 包含得分与 metrics 摘要、evidence', () => {
    const annos = buildXingjiaAnnotations([
      el({
        type: 'peak',
        score: 82,
        metrics: { 凸段占比: '62%', 首段坡: 0.71 },
        evidence: '8 方向剖面多数票判定',
        geometry: { lat: 30.1, lng: 120.2 },
      }),
    ]);
    expect(annos[0].detail).toContain('82');
    expect(annos[0].detail).toContain('凸段占比');
    expect(annos[0].detail).toContain('8 方向剖面多数票判定');
  });

  it('manualOverride 写入 detail', () => {
    const annos = buildXingjiaAnnotations([
      el({
        type: 'mountain_shape',
        manualOverride: { key: 'wuxing', value: '金星', note: '人工复核' },
        geometry: { lat: 30.1, lng: 120.2 },
      }),
    ]);
    expect(annos[0].detail).toContain('人工标注');
    expect(annos[0].detail).toContain('金星');
  });

  it('九星吉凶 tone：贪狼吉 / 破军凶 / 中性峰态', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'mountain_shape', label: '贪狼峰', geometry: { lat: 30.1, lng: 120.2 } }),
      el({ type: 'mountain_shape', label: '破军形', geometry: { lat: 30.2, lng: 120.2 } }),
      el({ type: 'peak', label: '直峰', geometry: { lat: 30.3, lng: 120.2 } }),
    ]);
    expect(annos[0].tone).toBe('auspicious');
    expect(annos[1].tone).toBe('inauspicious');
    expect(annos[2].tone).toBe('neutral');
  });

  it('标注 id 与要素 id 一致且唯一（可联动）', () => {
    const a = el({ type: 'peak', geometry: { lat: 30.1, lng: 120.2 } });
    const b = el({ type: 'peak', geometry: { lat: 30.2, lng: 120.2 } });
    const annos = buildXingjiaAnnotations([a, b]);
    expect(annos[0].id).toBe(a.id);
    expect(annos[1].id).toBe(b.id);
    expect(new Set(annos.map(x => x.id)).size).toBe(2);
  });

  it('priority：峰 8 / 穴星 10 用于标签碰撞保留', () => {
    const annos = buildXingjiaAnnotations([
      el({ type: 'peak', geometry: { lat: 30.1, lng: 120.2 } }),
      el({ type: 'xue', geometry: { lat: 30.2, lng: 120.2 } }),
    ]);
    expect(annos.find(a => a.category === 'physical')!.priority).toBe(8);
    expect(annos.find(a => a.category === 'luantou' && a.minZoom === 15)!.priority).toBe(10);
  });
});

describe('M2-T2.3 layer_sync 形家图层注册', () => {
  it('LAYER_MAP_ZH_TO_EN 含 形家 → xingjia', () => {
    expect(LAYER_MAP_ZH_TO_EN['形家']).toBe('xingjia');
  });

  it('LAYER_MAP_EN_TO_ZH 含 xingjia → 形家（双向幂等）', () => {
    expect(LAYER_MAP_EN_TO_ZH['xingjia']).toBe('形家');
    expect(LAYER_MAP_EN_TO_ZH[LAYER_MAP_ZH_TO_EN['形家']]).toBe('形家');
  });

  it('toYinLayerState 传 形家 开 → xingjia true 且 terrain 恒 true', () => {
    const state = toYinLayerState({ '形家': true });
    expect(state.xingjia).toBe(true);
    expect(state.terrain).toBe(true);
  });

  it('getDefaultLayers 含 形家 键（默认关闭）', () => {
    const defaults = getDefaultLayers();
    expect('形家' in defaults).toBe(true);
    expect(defaults['形家']).toBe(false);
  });

  it('fromYinLayerState 反向：xingjia true → 形家 true', async () => {
    const { fromYinLayerState } = await import('../../src/engine/fengshui/yin/layer_sync');
    const zh = fromYinLayerState({ xingjia: true } as any);
    expect(zh['形家']).toBe(true);
  });
});
