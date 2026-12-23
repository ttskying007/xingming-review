
/**
 * B2523 测试锁：多源水体校验标注（B2517 卫星×OSM 五态结论 → 2D 地图可视化）
 *
 * 多源相互校验第 2 期：B2517 把校验结论写进 details.satelliteWaterCross（引擎层），
 * 本轮把它转成卫星图标注（MapAnnotation，category=water）——
 * confirm=info / mismatch_osm_only、satellite_only=warning / both_silent=neutral /
 * unavailable=不生成（无信息量不标注，诚实化）。
 */
import { describe, it, expect } from 'vitest';

import { buildSatelliteAnnotations } from '../../src/engine/fengshui/yin/satellite_annotations';
import type { SatelliteWaterCross } from '../../src/engine/fengshui/yin/satellite_water_crosscheck';

const XUE: [number, number] = [34.2, 108.95];

const mkCross = (over: Partial<SatelliteWaterCross>): SatelliteWaterCross => ({
  status: 'confirm',
  ndwiMedian: 0.12,
  ndwiWaterRatio: 0.21,
  osmWaterCount: 3,
  sampledCount: 14,
  note: '测试注记',
  ...over,
});

describe('B2523 多源水体校验标注', () => {
  it('confirm → info 标注（含 NDWI 读数与 OSM 计数 detail）', () => {
    const annos = buildSatelliteAnnotations({
      xuePosition: XUE,
      waterCross: mkCross({ status: 'confirm' }),
    });
    const a = annos.find((x) => x.id === 'sat-water-cross');
    expect(a).toBeTruthy();
    expect(a!.category).toBe('water');
    expect(a!.tone).toBe('info');
    expect(a!.label).toContain('双证实');
    expect(a!.detail).toContain('NDWI');
    expect(a!.detail).toContain('OSM水体 3 条');
  });

  it('mismatch_osm_only / satellite_only → warning（矛盾可视化）', () => {
    for (const status of ['mismatch_osm_only', 'satellite_only'] as const) {
      const annos = buildSatelliteAnnotations({ xuePosition: XUE, waterCross: mkCross({ status }) });
      const a = annos.find((x) => x.id === 'sat-water-cross');
      expect(a?.tone).toBe('warning');
      expect(a?.label).toContain('不一致');
    }
  });

  it('both_silent → neutral；unavailable → 不生成标注', () => {
    const silent = buildSatelliteAnnotations({ xuePosition: XUE, waterCross: mkCross({ status: 'both_silent', ndwiMedian: null, ndwiWaterRatio: null }) });
    expect(silent.find((x) => x.id === 'sat-water-cross')?.tone).toBe('neutral');
    const unavail = buildSatelliteAnnotations({ xuePosition: XUE, waterCross: mkCross({ status: 'unavailable', ndwiMedian: null, ndwiWaterRatio: null }) });
    expect(unavail.find((x) => x.id === 'sat-water-cross')).toBeUndefined();
  });

  it('waterCross 缺省（undefined/null）不生成；useYinDerived 透传接线存在', () => {
    expect(buildSatelliteAnnotations({ xuePosition: XUE }).find((x) => x.id === 'sat-water-cross')).toBeUndefined();
    const { readFileSync } = require('node:fs');
    const uy = readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf-8');
    expect(uy).toContain('waterCross:');
    expect(uy).toContain('satelliteWaterCross');
  });
});
