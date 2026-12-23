/**
 * B2848 — NDWI 语义波段映射 + 零直连兜底移除锁（台账七百九）
 * 根因（日志驱动迭代，10-10/10-11 双窗 user_activity 实录）：NDWI 400 ×45。
 * ①服务端 dem_proxy /api/dem/ndwi bands 正则只收大写波段号，前端 satellite_index
 *   BAND_PLAN 传小写语义名 green/nir/red → 400「bands 非法」；
 * ②前端 fetchBand 对非 2xx 回退直连外部 WMS（buildWmsUrl）——破坏红线 6（客户端零直连）。
 * 修复：①服务端映射 green→B03/nir→B08/red→B04；②移除前端直连兜底（非 2xx→null）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('B2848 NDWI 语义波段映射', () => {
  it('锁1：服务端 dem_proxy 映射 green→B03/nir→B08/red→B04', () => {
    const src = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(src).toContain("green: 'B03', nir: 'B08', red: 'B04'");
    expect(src).toContain('B2848：兼容前端小写语义波段名');
  });

  it('锁2：前端 satellite_index 移除直连兜底——无 buildWmsUrl 引用', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/satellite_index.ts'), 'utf-8').replace(/\r\n/g, '\n');
    expect(src).not.toContain('buildWmsUrl(');
    expect(src).toContain('B2848：移除 404/502 时回退直连 WMS');
    expect(src).toContain('const res = await fetch(proxied, { signal });\n    if (!res.ok) return null;');
  });

  it('锁3：前端 BAND_PLAN 语义名不变（green/nir/red）——代理端兼容而非前端改签名', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/satellite_index.ts'), 'utf-8');
    expect(src).toContain("ndwi: ['green', 'nir']");
    expect(src).toContain("ndvi: ['green', 'nir', 'red']");
  });

  it('锁4：satellite_index 走服务端代理路径（/api/dem/ndwi）不变——红线 6 唯一通道', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/satellite_index.ts'), 'utf-8');
    expect(src).toContain('/api/dem/ndwi?bbox=');
  });
});
