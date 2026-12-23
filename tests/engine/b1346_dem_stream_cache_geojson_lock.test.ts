/**
 * B1346 永久锁：DEM 水系提取缓存 + GeoJSON 导出（B1343 spec 用户明确要求项：
 * 「提取结果持久化缓存、可导出 GeoJSON 验证」）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  extractDEMStreams,
  extractDEMStreamsCached,
  streamsToGeoJSON,
  demStreamCacheKey,
} from '../../src/engine/fengshui/yin/dem_stream_extraction';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const ENGINE = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8').replace(/\r\n/g, '\n');
const SCENE = readFileSync(resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf8').replace(/\r\n/g, '\n');

function makeValleyDEM(w = 40, h = 40): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ridge = Math.min(c, w - 1 - c);
      data[r * w + c] = ridge * 3 + (h - 1 - r) * 0.4;
    }
  }
  return { width: w, height: h, data, bbox: [110, 30, 110.04, 30.04], resolution: 10 };
}

describe('B1346 DEM 水系缓存 + GeoJSON 导出锁', () => {
  it('锁1 GeoJSON 结构合法：FeatureCollection/LineString/[lng,lat,elev] + accumulation 属性', () => {
    const ext = extractDEMStreams(makeValleyDEM(), { threshold: 40 });
    expect(ext.lines.length).toBeGreaterThanOrEqual(1);
    const gj = JSON.parse(streamsToGeoJSON(ext)) as any;
    expect(gj.type).toBe('FeatureCollection');
    expect(gj.features.length).toBe(ext.lines.length);
    const f = gj.features[0];
    expect(f.geometry.type).toBe('LineString');
    expect(f.geometry.coordinates.length).toBeGreaterThanOrEqual(2);
    const [lng, lat, elev] = f.geometry.coordinates[0];
    expect(lng).toBeGreaterThanOrEqual(110);
    expect(lng).toBeLessThanOrEqual(110.04);
    expect(lat).toBeGreaterThanOrEqual(30);
    expect(lat).toBeLessThanOrEqual(30.04);
    expect(typeof elev).toBe('number');
    expect(f.properties.accumulation).toBeGreaterThan(0);
  });

  it('锁2 缓存：同 DEM+参数返回同一结果对象（免重算）；DEM 变更或参数变更则重算', () => {
    const dem = makeValleyDEM();
    const a = extractDEMStreamsCached(dem, { threshold: 40 });
    const b = extractDEMStreamsCached(dem, { threshold: 40 });
    expect(b).toBe(a); // 同引用（缓存命中）
    const c = extractDEMStreamsCached(dem, { threshold: 50 });
    expect(c).not.toBe(a); // 阈值变 → 重算
    dem.data[0] += 5;
    const d = extractDEMStreamsCached(dem, { threshold: 40 });
    expect(d).not.toBe(a); // 数据变 → 重算
  });

  it('锁3 缓存键确定性：同 DEM 同键；数据变则键变', () => {
    const dem = makeValleyDEM();
    expect(demStreamCacheKey(dem)).toBe(demStreamCacheKey(dem));
    const dem2 = makeValleyDEM();
    dem2.data[7] += 1;
    expect(demStreamCacheKey(dem)).not.toBe(demStreamCacheKey(dem2));
  });

  it('锁4 引擎/UI 接线：缓存提取 + 导出方法 + 下载按钮落锁', () => {
    expect(ENGINE).toContain('extractDEMStreamsCached(dem, { threshold: 300, maxDim: 400 })');
    expect(ENGINE).toContain('exportDEMStreamGeoJSON(): string | null');
    expect(ENGINE).toContain('streamsToGeoJSON(this.demStreamResult)');
    expect(SCENE).toContain('exportDEMStreamGeoJSON()');
    expect(SCENE).toContain('dem_streams_');
    expect(SCENE).toContain('application/geo+json');
  });
});
