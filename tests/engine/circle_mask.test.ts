import { describe, it, expect } from 'vitest';
import { haversineDistanceKm, withinRadius, distanceToCircleEdgeKm } from '../../src/engine/fengshui/yin/terrain.ts';

describe('R2-3: 圆形搜索范围掩码纯函数', () => {
  // 北京天安门广场坐标
  const CENTER_LAT = 39.9087;
  const CENTER_LNG = 116.3974;
  const RADIUS_KM = 5;

  describe('haversineDistanceKm', () => {
    it('同点距离为 0', () => {
      expect(haversineDistanceKm(39.9, 116.4, 39.9, 116.4)).toBeCloseTo(0, 5);
    });

    it('北京→上海约 1067km（允许 ±5km 误差）', () => {
      const beijingLat = 39.9042, beijingLng = 116.4074;
      const shanghaiLat = 31.2304, shanghaiLng = 121.4737;
      const d = haversineDistanceKm(beijingLat, beijingLng, shanghaiLat, shanghaiLng);
      expect(d).toBeGreaterThan(1060);
      expect(d).toBeLessThan(1075);
    });

    it('1° 纬度差约 111km', () => {
      const d = haversineDistanceKm(39, 116, 40, 116);
      expect(d).toBeCloseTo(111.19, 0);
    });
  });

  describe('withinRadius', () => {
    it('圆心在圆内', () => {
      expect(withinRadius(CENTER_LAT, CENTER_LNG, CENTER_LAT, CENTER_LNG, RADIUS_KM)).toBe(true);
    });

    it('近距离点在圆内', () => {
      // 距圆心约 1km 的点
      expect(withinRadius(CENTER_LAT + 0.005, CENTER_LNG, CENTER_LAT, CENTER_LNG, RADIUS_KM)).toBe(true);
    });

    it('远距离点在圆外', () => {
      // 距圆心约 50km 的点（远超 5km 半径）
      expect(withinRadius(CENTER_LAT + 0.5, CENTER_LNG, CENTER_LAT, CENTER_LNG, RADIUS_KM)).toBe(false);
    });

    it('方形 bbox 四角在圆外（核心修复点：四角等距 ≠ 圆内）', () => {
      // 原 bug：searchRadiusKm/111 四方等距 → 正方形 bbox，
      // 四角距圆心 = radiusKm × √2 > radiusKm，应在圆外
      // 正方形 bbox 的角坐标（纬度/经度偏移 radiusKm/111 度）
      const delta = RADIUS_KM / 111;
      const cornerLat = CENTER_LAT + delta;
      const cornerLng = CENTER_LNG + delta;
      // 四角距圆心 = √2 × radiusKm ≈ 7.07km > 5km → 圆外
      expect(withinRadius(cornerLat, cornerLng, CENTER_LAT, CENTER_LNG, RADIUS_KM)).toBe(false);
    });

    it('方形 bbox 边中点在圆内（边上点距圆心 ≈ radiusKm）', () => {
      // 正方形 bbox 的边中点距圆心 ≈ radiusKm，由于 1° 纬度 ≈ 111.19km 而非 111km，
      // 用稍小的偏移确保在圆内（实际距离略小于 radiusKm）
      const delta = (RADIUS_KM - 0.1) / 111;
      const edgeLat = CENTER_LAT + delta;
      const edgeLng = CENTER_LNG;
      // 边中点距圆心 < radiusKm → 圆内
      expect(withinRadius(edgeLat, edgeLng, CENTER_LAT, CENTER_LNG, RADIUS_KM)).toBe(true);
    });
  });

  describe('distanceToCircleEdgeKm', () => {
    it('圆心距边缘 = radiusKm', () => {
      const d = distanceToCircleEdgeKm(CENTER_LAT, CENTER_LNG, CENTER_LAT, CENTER_LNG, RADIUS_KM);
      expect(d).toBeCloseTo(RADIUS_KM, 1);
    });

    it('圆外点返回负值', () => {
      // 距圆心 10km，半径 5km → 距边缘 = 5 - 10 = -5km
      const d = distanceToCircleEdgeKm(CENTER_LAT + 0.09, CENTER_LNG, CENTER_LAT, CENTER_LNG, RADIUS_KM);
      expect(d).toBeLessThan(0);
    });

    it('圆内近边缘点返回小正值', () => {
      // 距圆心约 4.5km，半径 5km → 距边缘 ≈ 0.5km
      const d = distanceToCircleEdgeKm(CENTER_LAT + 0.04, CENTER_LNG, CENTER_LAT, CENTER_LNG, RADIUS_KM);
      expect(d).toBeGreaterThan(0);
      expect(d).toBeLessThan(1);
    });

    it('方形 bbox 四角距圆边缘为负值（核心修复验证）', () => {
      // 四角距圆心 = √2 × radiusKm ≈ 7.07km > 5km
      // 距圆边缘 = 5 - 7.07 = -2.07km → 负值（圆外）
      const delta = RADIUS_KM / 111;
      const d = distanceToCircleEdgeKm(
        CENTER_LAT + delta, CENTER_LNG + delta,
        CENTER_LAT, CENTER_LNG, RADIUS_KM,
      );
      expect(d).toBeLessThan(0);
    });
  });
});
