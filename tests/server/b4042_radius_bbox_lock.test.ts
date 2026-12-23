/**
 * B4042b — `radiusKm` 必须真的决定 DEM 覆盖范围
 *
 * 实测（2026-11-08）：`POST /api/fengshui/yin {latitude, longitude, radiusKm: 2}` 拿到的 DEM bbox
 * 跨度只有 **0.77–0.86km**（100×100 @10m ≈ 1km）—— 因为 bbox 只从 `body.bbox` 取，
 * `radiusKm` 只写进 `searchRadiusKm`（圆约束 2km）。两个口径不一致 ⇒ 「寻龙范围 2km」名不副实，
 * 圆约束覆盖范围外也失效，明堂/水系判据在过小窗口里必然失真。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { bboxFromRadius } from '../../server/geo_input_validation.ts';

const SERVER = fs.readFileSync('server.ts', 'utf8');

describe('B4042b 半径 → bbox', () => {
  it('锁1：2km 半径在 39.9°N ⇒ 纬度半宽 ≈ 2/111.32°，经度半宽按 cos 放大', () => {
    const bb = bboxFromRadius(39.9075, 116.3972, 2)!;
    expect(bb).toBeTruthy();
    const [w, s, e, n] = bb;
    const dLat = ((n - s) / 2) * 111.32;
    const dLng = ((e - w) / 2) * 111.32 * Math.cos((39.9075 * Math.PI) / 180);
    expect(dLat).toBeCloseTo(2, 1);   // ≈2km
    expect(dLng).toBeCloseTo(2, 1);   // ≈2km（已按 cos 修正）
    expect(e - w).toBeGreaterThan(n - s); // 经度跨度更大
  });

  it('锁2（反证·非法输入）：极区/半径≤0/非有限 ⇒ null（不构造退化 bbox）', () => {
    expect(bboxFromRadius(89, 0, 2)).toBeNull();   // |lat|>85
    expect(bboxFromRadius(30, 120, 0)).toBeNull();
    expect(bboxFromRadius(30, 120, -1)).toBeNull();
    expect(bboxFromRadius(NaN, 120, 2)).toBeNull();
    expect(bboxFromRadius(30, 120, Infinity)).toBeNull();
  });

  it('锁3（回退·B4042d）：server **不再**用 radiusKm 自动扩 bbox，只记录请求半径', () => {
    /**
     * 为什么要回退：实测自动扩 2km ⇒ 网格要 300×300 被钳到 100、上游瓦片批次 30→**80 批**、
     * 四源各 8s 超时 ⇒ 降级**合成地形**（比修之前更差）；补"半径→分辨率自适应"仍失败。
     * 结论：默认 10m 下可得范围就是 ~1km（上游约束），擅自扩大反而更糟 ⇒ 只做诚实化。
     */
    expect(SERVER).not.toContain('input.bbox = bb as [number, number, number, number]');
    expect(SERVER).toContain('requestedRadiusKm = rk');
    expect(SERVER).toContain('B4042d');
  });
});
