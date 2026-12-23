/**
 * B4646 —— 2D 水系按来源区分：DEM 推演 = 虚线/更淡 + tooltip 自曝"非实测"
 * （3D 早已区分，2D 此前只按来水/去水上色 ⇒ 用户会把推演当实测）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isInferredWater, waterLineStyle, waterTooltipText } from '../../src/components/visualizations/yin2d_water_style';

describe('B4646 水系来源区分', () => {
  it('① 只有显式 dem_inferred 才算推演（其它/缺失按实测，避免误标）', () => {
    expect(isInferredWater({ source: 'dem_inferred' })).toBe(true);
    expect(isInferredWater({ source: 'osm' })).toBe(false);
    expect(isInferredWater({})).toBe(false);
    expect(isInferredWater(undefined)).toBe(false);
  });

  it('② 推演水：虚线 + 更细 + 更淡；实测水保持原样（含原 dashArray）', () => {
    const base = { color: '#00CED1', weight: 4, opacity: 0.85 };
    expect(waterLineStyle({ source: 'osm' }, base)).toEqual(base);
    const inf = waterLineStyle({ source: 'dem_inferred' }, base);
    expect(inf.dashArray).toBe('4,5');
    expect(inf.weight).toBe(2);            // round(4*0.6)
    expect(inf.opacity).toBeLessThanOrEqual(0.4);
    // 去水原本就是虚线，推演仍应保持虚线（不能变实线）
    expect(waterLineStyle({ source: 'dem_inferred' }, { ...base, dashArray: '10,6' }).dashArray).toBe('4,5');
  });

  it('③ tooltip：推演水必须自曝「DEM 推演（非实测）」', () => {
    expect(waterTooltipText({ flowType: '来水', name: '沙河', distance: 320, source: 'osm' })).toBe('来水·沙河 · 距穴 320m');
    expect(waterTooltipText({ flowType: '来水', name: '沙河', distance: 320, source: 'dem_inferred' })).toContain('DEM 推演（非实测）');
  });

  it('④ 接线：两处水法折线都用 waterLineStyle / waterTooltipText', () => {
    const src = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect((src.match(/\.\.\.waterLineStyle\(wf/g) ?? []).length).toBe(2);
    expect((src.match(/waterTooltipText\(wf/g) ?? []).length).toBe(2);
  });

  it('⑤ 反证：把推演判断改成"永远 true" ⇒ ① 会红', () => {
    expect(isInferredWater({ source: 'osm' })).toBe(false);
  });
});
