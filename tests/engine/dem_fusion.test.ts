/**
 * DEM 双源融合测试（dragon-vein-overhaul 决策①）
 *
 * 数据源实测结论（2025-02）：OpenTopoData 无 ALOS 系数据集（可用仅 mapzen/aster30m/
 * etopo1/srtm30m/srtm90m/ned10m-US），ASF/AWS Open Data 候选桶均不可匿名访问。
 * 因此本测试验证通用反方差加权融合框架 + 自定义源注入点，不验证具体 ALOS 端点。
 */
import { describe, it, expect } from 'vitest';
import { fuseDEMGrids } from '../../src/engine/fengshui/dem_client';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

function mkDEM(source: string, value: number, opts?: Partial<DEMGrid['metadata']>): DEMGrid {
  const width = 20;
  const height = 15;
  const data = new Float32Array(width * height).fill(value);
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0543, 39.0407],
    resolution: 30,
    metadata: {
      source: source as never,
      actualResolution: 30,
      validRate: 1,
      degraded: false,
      ...opts,
    },
  };
}

describe('fuseDEMGrids 反方差加权融合', () => {
  it('copernicus(σ=4) : terrarium(σ=10) ≈ 86%:14%（1/16 vs 1/100）', () => {
    const a = mkDEM('copernicus-gl30', 100);
    const b = mkDEM('terrarium', 200);
    const fused = fuseDEMGrids(a, b);
    expect(fused).not.toBe(a);
    const wA = (1 / 16) / ((1 / 16) + (1 / 100));
    // 首个像素
    expect(fused.data[0]).toBeCloseTo(wA * 100 + (1 - wA) * 200, 1);
    expect(fused.metadata?.source).toBe('fused:copernicus-gl30+terrarium');
    expect(fused.metadata?.warning).toContain('双源融合');
    // 融合是增强而非降级（P2 修复）：degraded:false，避免触发 yin/index.ts "DEM 质量降级"误导警告
    expect(fused.metadata?.degraded).toBe(false);
    // σ_fused 元数据重算：1/√(1/16+1/100) ≈ 3.7m
    expect(fused.metadata?.quality?.estimatedAccuracy).toBeCloseTo(3.7, 1);
  });

  it('同精度源直接返回 primary 不融合', () => {
    const a = mkDEM('open-meteo', 100);       // σ=4
    const b = mkDEM('copernicus-gl30', 999);  // σ=4
    expect(fuseDEMGrids(a, b)).toBe(a);
  });

  it('合成数据拒绝参与融合（诚实化）', () => {
    const a = mkDEM('synthetic', 50, { synthetic: true });
    const b = mkDEM('terrarium', 500);
    expect(fuseDEMGrids(a, b)).toBe(a);
    expect(fuseDEMGrids(b, a)).toBe(b);
  });

  it('未知源名按默认 σ=12 处理但仍可融合已知对', () => {
    const a = mkDEM('custom:some-alos-mirror', 80);   // σ 默认 12
    const b = mkDEM('opentopo-srtm30', 120);          // σ=16
    const fused = fuseDEMGrids(a, b);
    // wA = (1/144)/((1/144)+(1/256)) ≈ 0.64 → 融合发生
    expect(fused.data[0]).toBeGreaterThan(80);
    expect(fused.data[0]).toBeLessThan(120);
  });

  it('bbox 不一致时按地理坐标 bilinear 对齐（非索引堆叠）', () => {
    const target = mkDEM('copernicus-gl30', 100);
    const shifted: DEMGrid = {
      ...mkDEM('terrarium', 200),
      bbox: [115.9, 38.95, 116.0043, 38.9907], // 向西南偏移 ~5km：重叠仅约 10%
    };
    const fused = fuseDEMGrids(target, shifted);
    for (let i = 0; i < fused.data.length; i++) {
      expect(Number.isFinite(fused.data[i])).toBe(true);
      expect(fused.data[i]).toBeGreaterThan(90);
      expect(fused.data[i]).toBeLessThan(210);
    }
  });

  it('secondary bbox 覆盖外像素回退 primary 值（不用边缘外推假数据掺融合）', () => {
    const target = mkDEM('copernicus-gl30', 100);
    const shifted: DEMGrid = {
      ...mkDEM('terrarium', 200),
      bbox: [115.9, 38.95, 116.0043, 38.9907],
    };
    const fused = fuseDEMGrids(target, shifted);
    const [tMinLng, tMinLat, tMaxLng, tMaxLat] = target.bbox;
    const [, , sMaxLng, sMaxLat] = shifted.bbox;
    // 取 target 网格的东北角（远离 secondary bbox）：行列定位后断言恒等于 primary 值
    const row = 1; // 靠北（lat 接近 tMaxLat=39.0407 > sMaxLat=38.9907）
    const col = target.width - 1; // 靠东（lng 接近 tMaxLng=116.0543 > sMaxLng=116.0043）
    expect(fused.data[row * target.width + col]).toBe(100); // = primary 值，非 200×权重
    // 语义验证：该像素确实在 secondary bbox 外
    const lat = tMaxLat - (row / (target.height - 1)) * (tMaxLat - tMinLat);
    expect(lat).toBeGreaterThan(sMaxLat);
  });

  it('NaN 像素防御：secondary 无效像素取 primary 值，无 NaN 扩散', () => {
    const a = mkDEM('copernicus-gl30', 100);
    const b = mkDEM('terrarium', 200);
    b.data[5] = NaN; // secondary 单个无效像素
    const fused = fuseDEMGrids(a, b);
    expect(Number.isFinite(fused.data[5])).toBe(true);
    expect(fused.data[5]).toBe(100); // 回退 primary
    // 其他像素仍正常融合
    const wA = (1 / 16) / ((1 / 16) + (1 / 100));
    expect(fused.data[0]).toBeCloseTo(wA * 100 + (1 - wA) * 200, 1);
  });

  it('相关源族黑名单：copernicus-gl30 与 open-meteo 同族不融合（防双计误差）', () => {
    const a = mkDEM('copernicus-gl30', 100); // σ=4
    const b = mkDEM('open-meteo', 300);      // σ=4（同族 GLO-30/GLO-90，误差强相关）
    expect(fuseDEMGrids(a, b)).toBe(a);
    expect(fuseDEMGrids(b, a)).toBe(b);
  });
});
