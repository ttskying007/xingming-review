/**
 * B3104 锁：五大水局机判（《人子须知》水法·五大水局，FSLX_053）
 * 朝水局逆水朝堂发福最速/顺水局须下关有力/横水局贵在环抱/聚水局诸水融聚天心/旱龙局低田掌心窝为水论
 */
import { describe, expect, it } from 'vitest';
import { detectWaterJu, analyzeWaterExtended } from '../../src/engine/fengshui/yin/water_extended.ts';
import type { WaterFeature } from '../../src/engine/fengshui/types.ts';

const w = (direction: string, distance: number, flowType: string, kind?: WaterFeature['kind']): WaterFeature =>
  ({ direction, distance, flowType, kind });

describe('B3104 五大水局机判', () => {
  it('聚水局：穴前 1500m 内面状水体（lake）', () => {
    const r = detectWaterJu(180, null, null, [w('丙', 800, '来水', 'lake')]);
    expect(r?.ju).toBe('聚水局');
    expect(r?.tone).toBe('auspicious');
    expect(r?.verdict).toContain('诸水融聚天心');
    expect(r?.evidence).toContain('湖泊');
  });

  it('聚水局：reservoir 透传 + 距离上限 1500m 边界', () => {
    const hit = detectWaterJu(180, null, null, [w('丙', 1500, '来水', 'reservoir')]);
    expect(hit?.ju).toBe('聚水局');
    const miss = detectWaterJu(180, null, null, [w('丙', 1501, '来水', 'reservoir')]);
    expect(miss?.ju).not.toBe('聚水局');
  });

  it('朝水局：来水方位与朝向夹角 ≤45°（午向午来水）', () => {
    const r = detectWaterJu(180, w('午', 500, '来水'), null, [w('午', 500, '来水')]);
    expect(r?.ju).toBe('朝水局');
    expect(r?.tone).toBe('auspicious');
    expect(r?.verdict).toContain('逆水朝堂发福最速');
  });

  it('横水局：来卯去酉分居两侧、均不在穴前扇区', () => {
    const r = detectWaterJu(180, w('卯', 600, '来水'), w('酉', 700, '去水'), [w('卯', 600, '来水'), w('酉', 700, '去水')]);
    expect(r?.ju).toBe('横水局');
    expect(r?.verdict).toContain('贵在环抱');
  });

  it('顺水局：去水在穴前顺去（warning 提示下关）', () => {
    const r = detectWaterJu(250, w('午', 900, '来水'), w('酉', 400, '去水'), [w('午', 900, '来水'), w('酉', 400, '去水')]);
    expect(r?.ju).toBe('顺水局');
    expect(r?.tone).toBe('warning');
    expect(r?.verdict).toContain('须下关有力');
  });

  it('旱龙局：无任何水系 → 低田掌心窝为水论', () => {
    const r = detectWaterJu(180, null, null, []);
    expect(r?.ju).toBe('旱龙局');
    expect(r?.verdict).toContain('低田掌心窝');
  });

  it('不强判：来去同侧（壬345°/乾315° vs 朝向180°）→ null', () => {
    const r = detectWaterJu(180, w('壬', 500, '来水'), w('乾', 600, '去水'), [w('壬', 500, '来水'), w('乾', 600, '去水')]);
    expect(r).toBeNull();
  });

  it('优先级：聚水 > 朝水（湖与来水并存主=聚水）', () => {
    const r = detectWaterJu(180, w('午', 500, '来水'), null, [w('午', 500, '来水'), w('丙', 800, '来水', 'reservoir')]);
    expect(r?.ju).toBe('聚水局');
  });

  it('analyzeWaterExtended 接线：waterJu 产出 + water-form 标注 + features 联动', () => {
    const dem = { width: 8, height: 8, resolution: 30, bbox: [109.0, 34.0, 109.02, 34.02], data: new Float32Array(64).fill(500) } as never;
    const res = analyzeWaterExtended(dem, [34.01, 109.01], 180, w('午', 500, '来水'), null, [w('午', 500, '来水')]);
    expect(res.waterJu?.ju).toBe('朝水局');
    const juAnno = res.annotations.find(a => a.id.includes('waterju'));
    expect(juAnno).toBeTruthy();
    expect(juAnno?.label).toContain('水局·朝水局');
    expect(res.features).toContain('mingtang_water');
  });

  it('analyzeWaterExtended 接线：聚水局 → water_gathering feature + water_jujie termId', () => {
    const dem = { width: 8, height: 8, resolution: 30, bbox: [109.0, 34.0, 109.02, 34.02], data: new Float32Array(64).fill(500) } as never;
    const res = analyzeWaterExtended(dem, [34.01, 109.01], 180, null, null, [w('丙', 800, '来水', 'lake')]);
    expect(res.waterJu?.ju).toBe('聚水局');
    const juAnno = res.annotations.find(a => a.id.includes('waterju'));
    expect(juAnno?.termId).toBe('water_jujie');
    expect(res.features).toContain('water_gathering');
  });
});
