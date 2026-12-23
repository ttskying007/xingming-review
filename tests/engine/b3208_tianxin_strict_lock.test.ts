import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectWaterJu, analyzeWaterExtended } from '../../src/engine/fengshui/yin/water_extended';
import type { WaterFeature } from '../../src/engine/fengshui/types';

/**
 * B3208 锁：明堂水体精判——「天心水聚」严格义（B3204 诚实化登记项闭环）
 * 背景：B3204 豁免用宽松聚水局机判（面状水体 ≤1500m）≈天心水聚，登记「严格义后续」。
 * 本批：WaterJuResult 增 tianxin?: boolean 严格义字段——面状水体与朝向夹角 ≤45°（明堂正中）才 true；
 *       割脚水豁免（yin/index.ts foot_cutting_water）仅在 tianxin===true 时生效；
 *       宽松聚水局条（FSLX_053 五大水局机判）不受影响。
 * 语证：《地理古镜》穴前忌割脚水诀「离穴满寻不足虑，天心水聚自然休」；
 *       《人子须知》FSLX_053「聚水局诸水融聚天心最为上格」。
 */

const w = (direction: string, distance: number, flowType: string, kind?: WaterFeature['kind']): WaterFeature =>
  ({ direction, distance, flowType, kind });

describe('B3208 明堂水体精判（天心严格义）锁', () => {
  it('聚水局：水体在朝向扇区（午向丙水 15°）→ tianxin=true', () => {
    const r = detectWaterJu(180, null, null, [w('丙', 800, '来水', 'lake')]);
    expect(r?.ju).toBe('聚水局');
    expect(r?.tianxin).toBe(true);
    expect(r?.evidence).toContain('天心正中');
  });

  it('聚水局：水体偏离朝向扇区（午向乾水 135°）→ tianxin=false（宽松条仍在）', () => {
    const r = detectWaterJu(180, null, null, [w('乾', 800, '来水', 'lake')]);
    expect(r?.ju).toBe('聚水局');
    expect(r?.tianxin).toBe(false);
    expect(r?.evidence).toContain('非朝向扇区');
  });

  it('扇区边界：夹角 30°（午向未水）→ tianxin=true；60°（申水）→ false', () => {
    const hit = detectWaterJu(180, null, null, [w('未', 800, '来水', 'lake')]);
    expect(hit?.tianxin).toBe(true);
    const miss = detectWaterJu(180, null, null, [w('申', 800, '来水', 'lake')]);
    expect(miss?.tianxin).toBe(false);
  });

  it('非聚水局（朝/顺/横/旱龙）不填 tianxin（undefined）', () => {
    expect(detectWaterJu(180, w('午', 500, '来水'), null, [])?.tianxin).toBeUndefined();
    expect(detectWaterJu(180, null, null, [])?.tianxin).toBeUndefined();
  });

  it('analyzeWaterExtended 接线：evidence 含夹角+天心标注透传', () => {
    const dem = { width: 8, height: 8, resolution: 30, bbox: [109.0, 34.0, 109.02, 34.02], data: new Float32Array(64).fill(500) } as never;
    const res = analyzeWaterExtended(dem, [34.01, 109.01], 180, null, null, [w('丙', 800, '来水', 'lake')]);
    expect(res.waterJu?.tianxin).toBe(true);
    const juAnno = res.annotations.find(a => a.id.includes('waterju'));
    expect(juAnno?.detail ?? '').toContain('天心');
  });

  it('豁免消费面：yin/index.ts 豁免仅 tianxin===true 生效（源码锚）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(src).toContain("_waterJuRes?.ju === '聚水局' && _waterJuRes?.tianxin === true");
    expect(src).toContain('B3208 精判：天心严格义=面状水体在朝向 ±45° 前扇区');
  });

  it('B3104 聚水局宽松条不回退（evidence 仍含湖泊+1500 边界）', () => {
    const hit = detectWaterJu(180, null, null, [w('丙', 1500, '来水', 'reservoir')]);
    expect(hit?.ju).toBe('聚水局');
    const miss = detectWaterJu(180, null, null, [w('丙', 1501, '来水', 'reservoir')]);
    expect(miss?.ju).not.toBe('聚水局');
    expect(hit?.evidence).toContain('水库');
  });

  it('语证锚：dili_gujing 割脚水诀+FSLX_053 聚水局语料在案', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/dili_gujing.txt'), 'utf-8');
    expect(corpus).toContain('离穴满寻不足虑，天心水聚自然休');
  });
});
