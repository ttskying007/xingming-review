/**
 * B2826 — 卫星指数 bbox 有限性守卫锁（台账六百八十七）
 * 背景：10-11 行为日志实录 GET /api/dem/ndwi 400×3（bodyDigest {} ——bbox=undefined 序列化）。
 * dem 缓存回放/异常路径可能缺 bbox → fetchSatelliteIndex 产出非法 URL → 服务端正确拒绝但产生
 * 无效出站噪音。修复：yin/index.ts NDWI/NDVI 拉取前 bbox 有限性守卫（非有限→Promise.resolve(null)）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('B2826 ndwi/ndvi bbox 守卫', () => {
  it('锁1：yin/index.ts 含 B2826 bbox 守卫——ndwi/ndvi 双拉取均在守卫分支内', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(src).toContain('B2826：bbox 有限性守卫');
    expect(src).toContain("const __bboxOk = Array.isArray(__bboxRaw) && __bboxRaw.length === 4 &&");
    expect(src).toContain("__bboxRaw.every((n) => Number.isFinite(n))");
    // ndwi 与 ndvi 两处拉取都必须走守卫（计数 __bboxOk ? 分支 ≥ 2）
    // B3415：源文件 CRLF，按「__bboxOk ?」出现次数计数（锁意=ndwi/ndvi 两处都走守卫）
    const guardUses = (src.match(/__bboxOk\s*\?/g) ?? []).length;
    expect(guardUses).toBeGreaterThanOrEqual(2);
  });

  it('锁2：服务端 ndwi 路由保留 bbox 严格校验（400 语义不回退）', () => {
    const src = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(src).toContain("bbox 须为 west,south,east,north");
    expect(src).toContain("parts.some((n) => !Number.isFinite(n))");
  });
});
