/**
 * B4319 —— 逆地理缓存键从 **1.1 米** 对齐到 **≈111 米**（否则"几乎不缓存"）
 *
 * 现场（B4317 新增的慢 geo 日志）：`GET /api/geo/reverse 2,519ms` —— 每个新点位第一次都要付满。
 * 原键 `toFixed(5)` ≈ **1.1m**：地图点选只要差几十米就 miss。
 * 处置：`snapCoord(3 位小数)` —— **键与上游查询都用对齐坐标**（与 B4308 的 OSM 键同口径），
 * 否则同一 key 会按"谁先到"缓存不同点的名字（顺序依赖）。
 * 代价如实：返回地名可能对应 ≤111m 外的点（仅显示用途，无判据依赖）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');

describe('B4319 逆地理缓存键对齐', () => {
  it('① 键用 3 位小数（不再是 5 位）', () => {
    expect(SRC).toContain('const cacheKey = `rev:${qLat.toFixed(3)},${qLng.toFixed(3)}`;');
    expect(SRC).not.toContain('const cacheKey = `rev:${lat.toFixed(5)},${lng.toFixed(5)}`;');
  });

  it('② 上游查询也用对齐坐标（否则同一 key 缓存"谁先到"的结果）', () => {
    expect(SRC).toContain('amapReverse(k, qLat, qLng)');
    expect(SRC).toContain('nominatimReverse(qLat, qLng');
    expect(SRC).not.toContain('amapReverse(k, lat, lng)');
  });

  it('③ 对齐函数规避 -0（否则 -0 与 0 会生成两个不同 key）', () => {
    expect(SRC).toContain('const snapCoord = (v: number) =>');
    expect(SRC).toContain('return n === 0 ? 0 : n;');
  });

  it('④ 反证：入参校验仍用原始 lat/lng（对齐不能把非法值洗成合法）', () => {
    const guardIdx = SRC.indexOf("if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90");
    const snapIdx = SRC.indexOf('const snapCoord = (v: number) =>');
    expect(guardIdx).toBeGreaterThan(-1);
    expect(snapIdx).toBeGreaterThan(guardIdx);   // 先校验、后对齐
  });
});
