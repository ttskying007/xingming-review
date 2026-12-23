/**
 * W1b 统一地理映射函数测试 — geoToScene / sceneToGeo
 *
 * 断言：
 * 1. 往返精度：geoToScene → sceneToGeo 误差 < 1e-9 度
 * 2. 原点语义：bbox 西北角 → (0,0)，x 向东递增、z 向南递增
 * 3. 米制正确性：纬度 1° ≈ 110540m × terrainScale
 */
import { describe, it, expect } from 'vitest';
import { geoToScene, sceneToGeo } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const BBOX: [number, number, number, number] = [110.25, 24.6, 110.35, 24.7]; // [minLng, minLat, maxLng, maxLat]
const SCALE = 0.01;

describe('fengshui geo mapping (yin 3d engine)', () => {
  it('往返精度：bbox 内网格点 geoToScene→sceneToGeo 误差 < 1e-9 度', () => {
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) {
        const lat = BBOX[1] + (BBOX[3] - BBOX[1]) * (i / 10);
        const lng = BBOX[0] + (BBOX[2] - BBOX[0]) * (j / 10);
        const p = geoToScene(lat, lng, BBOX, SCALE);
        const back = sceneToGeo(p.x, p.z, BBOX, SCALE);
        expect(Math.abs(back.lat - lat)).toBeLessThan(1e-9);
        expect(Math.abs(back.lng - lng)).toBeLessThan(1e-9);
      }
    }
  });

  it('原点语义：西北角 (maxLat, minLng) → (0, 0)', () => {
    const p = geoToScene(BBOX[3], BBOX[0], BBOX, SCALE);
    expect(p.x).toBeCloseTo(0, 10);
    expect(p.z).toBeCloseTo(0, 10);
  });

  it('方向语义：x 向东递增，z 向南递增（北在 -z 侧）', () => {
    const west = geoToScene(24.65, 110.26, BBOX, SCALE);
    const east = geoToScene(24.65, 110.34, BBOX, SCALE);
    expect(east.x).toBeGreaterThan(west.x);

    const north = geoToScene(24.69, 110.3, BBOX, SCALE);
    const south = geoToScene(24.61, 110.3, BBOX, SCALE);
    expect(south.z).toBeGreaterThan(north.z);
  });

  it('米制正确性：纬度跨度 0.1° ≈ 11054m × terrainScale', () => {
    const sw = geoToScene(BBOX[1], BBOX[0], BBOX, SCALE);
    // z 全跨度 = (maxLat-minLat) × 110540 × scale = 0.1 × 110540 × 0.01 = 110.54
    expect(sw.z).toBeCloseTo(0.1 * 110540 * SCALE, 6);
  });

  it('经度米制含纬度余弦修正（中纬度 cos 因子）', () => {
    const se = geoToScene(BBOX[1], BBOX[2], BBOX, SCALE);
    const cosLat = Math.cos(((BBOX[1] + BBOX[3]) / 2) * Math.PI / 180);
    expect(se.x).toBeCloseTo(0.1 * 111320 * cosLat * SCALE, 6);
  });

  it('terrainScale 线性缩放场景坐标', () => {
    const p1 = geoToScene(24.65, 110.3, BBOX, 0.01);
    const p2 = geoToScene(24.65, 110.3, BBOX, 0.02);
    expect(p2.x).toBeCloseTo(p1.x * 2, 9);
    expect(p2.z).toBeCloseTo(p1.z * 2, 9);
  });
});
