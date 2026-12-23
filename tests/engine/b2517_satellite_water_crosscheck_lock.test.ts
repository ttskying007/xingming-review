
/**
 * B2517 测试锁：卫星 NDWI × OSM 水体交叉校验（多源相互校验）
 *
 * 用户需求：除 OSM 外基于地图数据/卫星图片识别并**相互校验**。
 * 现有校验族（B1050-B1063）均为 OSM×DEM；NDWI 此前仅展示叠加未参与校验。
 * 本模块补齐栅格信号×矢量标注交叉：confirm / mismatch_osm_only / satellite_only /
 * both_silent / unavailable 五态，阈值常量落锁防漂移。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  crosscheckSatelliteWater,
  NDWI_WATER_THRESHOLD,
  NDWI_DRY_THRESHOLD,
  NDWI_WATER_RATIO_THRESHOLD,
} from '../../src/engine/fengshui/yin/satellite_water_crosscheck';
import type { SatelliteIndexResult } from '../../src/engine/fengshui/yin/satellite_index';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

/** 构造 NDWI 栅格：全部填充指定值 */
function makeGrid(values: number[]): SatelliteIndexResult {
  return { grid: values, cols: values.length, rows: 1, bounds: [100, 30, 101, 31], min: Math.min(...values), max: Math.max(...values), validCount: values.length } as unknown as SatelliteIndexResult;
}

describe('B2517 卫星×OSM 水体交叉校验', () => {
  it('阈值常量符合设计口径（NDWI>0 水体 / ≤-0.1 非水 / 占比 8%）', () => {
    expect(NDWI_WATER_THRESHOLD).toBe(0);
    expect(NDWI_DRY_THRESHOLD).toBe(-0.1);
    expect(NDWI_WATER_RATIO_THRESHOLD).toBeCloseTo(0.08);
  });

  it('OSM 有水 + NDWI 中位 >0 → confirm（两源一致）', () => {
    // 9 个采样点栅格，水体中点全 >0
    const grid = new Array(64).fill(0.3);
    const r = crosscheckSatelliteWater(makeGrid(grid), [
      { name: '潏河', type: 'river', coordinates: [[30.2, 100.2], [30.4, 100.4], [30.6, 100.6]] },
    ]);
    expect(r?.status).toBe('confirm');
    expect(r?.sampledCount).toBe(1);
    expect(r?.ndwiMedian).toBeGreaterThan(0);
    expect(r?.note).toContain('一致');
  });

  it('OSM 有水 + NDWI 中位 ≤-0.1 → mismatch_osm_only（季节性/陈旧提示）', () => {
    const grid = new Array(64).fill(-0.35);
    const r = crosscheckSatelliteWater(makeGrid(grid), [
      { name: '干涸河', type: 'stream', coordinates: [[30.2, 100.2], [30.4, 100.4]] },
    ]);
    expect(r?.status).toBe('mismatch_osm_only');
    expect(r?.note).toContain('季节性干涸');
  });

  it('NDWI 处于过渡带 (-0.1, 0] → unavailable 不强判', () => {
    const grid = new Array(64).fill(-0.05);
    const r = crosscheckSatelliteWater(makeGrid(grid), [
      { name: '小溪', type: 'stream', coordinates: [[30.2, 100.2], [30.4, 100.4]] },
    ]);
    expect(r?.status).toBe('unavailable');
    expect(r?.note).toContain('过渡带');
  });

  it('OSM 无水 + NDWI 强水体占比 >8% → satellite_only（地图覆盖缺口）', () => {
    // 64 像元中 12 个 >0（18.75%）
    const grid = new Array(64).fill(-0.4);
    for (let i = 0; i < 12; i++) grid[i] = 0.5;
    const r = crosscheckSatelliteWater(makeGrid(grid), []);
    expect(r?.status).toBe('satellite_only');
    expect((r?.ndwiWaterRatio ?? 0) > 0.08).toBe(true);
    expect(r?.note).toContain('覆盖缺口');
  });

  it('OSM 无水 + NDWI 无强水体 → both_silent（一致无水）', () => {
    const grid = new Array(64).fill(-0.4);
    const r = crosscheckSatelliteWater(makeGrid(grid), []);
    expect(r?.status).toBe('both_silent');
  });

  it('卫星不可用（validCount=0）→ OSM 有水 unavailable / OSM 无水 null', () => {
    const empty = makeGrid([]);
    (empty as unknown as { validCount: number }).validCount = 0;
    expect(crosscheckSatelliteWater(empty, [{ coordinates: [[30, 100]] }])?.status).toBe('unavailable');
    expect(crosscheckSatelliteWater(empty, [])).toBeNull();
    expect(crosscheckSatelliteWater(null, [{ coordinates: [[30, 100]] }])?.status).toBe('unavailable');
  });

  it('OSM 水体坐标缺/type 缺时健壮（无坐标点跳过采样）', () => {
    const grid = new Array(64).fill(0.3);
    const r = crosscheckSatelliteWater(makeGrid(grid), [{ name: '坏数据' } as never, { coordinates: [] } as never]);
    expect(r?.status).toBe('unavailable');
    expect(r?.note).toContain('范围外');
  });
});

describe('B2517 引擎与前端接线锁', () => {
  it('analyzeYinHouse details 挂 satelliteWaterCross（crosscheckSatelliteWater 导入+调用）', () => {
    const engine = read('src/engine/fengshui/yin/index.ts');
    expect(engine).toContain("from './satellite_water_crosscheck.ts'");
    /**
     * B4440 按能力迁移：NDWI 不可用时**返回的是非 null 的 unavailable 对象**，
     * 现在先判 `status`，不可用再走影像 RGB 兜底 ⇒ 断言跟到"两条路径都在"。
     */
    expect(engine).toContain('const ndwi = crosscheckSatelliteWater(satelliteCtx, osmWaterBodies);');
    expect(engine).toContain("if (ndwi && ndwi.status !== 'unavailable') return ndwi;");
    expect(engine).toContain('crosscheckWaterWithImagery(');
  });

  it('YinResultsPanel 展示卫星×地图校验行（五态文案落锁）', () => {
    const ui = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(ui).toContain('satelliteWaterCross');
    // B4440：标题随证据来源切换（NDWI / 天地图影像 RGB），两者都要在
    expect(ui).toContain('卫星×地图水体校验');
    expect(ui).toContain('影像×地图水体校验');
    expect(ui).toContain("'卫星见水/OSM缺失'");
    expect(ui).toContain("'OSM有水/卫星非水'");
    expect(ui).toContain("'两源一致'");
  });
});
