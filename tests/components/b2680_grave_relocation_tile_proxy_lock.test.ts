import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2680 — 迁坟面板瓦片代理红线修复锁（台账 545）
 * 实机发现（Playwright + 迁坟面板）：地图 tileCount=10 loadedCount=0（全空）——
 * 根因=L.tileLayer 直连 https://{s}.tile.openstreetmap.org（违反红线⑥
 * 「服务端为地理出站唯一通道：客户端零直连地图瓦片」，其他面板均走 /api/tiles 代理）。
 * 修复：与 TerrainMap 同源 tile_fallback 常量（TILE_PROXY_ENABLED ? OSM_TILE_URL_PROXY_LEAFLET : DIRECT）。
 */

describe('B2680 迁坟面板瓦片代理红线', () => {
  const src = readFileSync(join(__dirname, '../../src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');

  it('锁1：不再直连 openstreetmap.org（红线⑥）', () => {
    expect(src).not.toContain('https://{s}.tile.openstreetmap.org');
  });

  it('锁2：走 tile_fallback 代理常量（与 TerrainMap 同源）', () => {
    expect(src).toContain('OSM_TILE_URL_PROXY_LEAFLET');
    expect(src).toContain('TILE_PROXY_ENABLED');
    expect(src).toContain('OSM_TILE_URL_DIRECT_LEAFLET'); // 构建期降级回退
    expect(src).toContain('B2680');
  });

  it('锁3：代理常量定义与服务端路由在位（/api/tiles/osm）', () => {
    const fb = readFileSync(join(__dirname, '../../src/utils/tile_fallback.ts'), 'utf-8');
    expect(fb).toContain("'/api/tiles/osm/{z}/{x}/{y}.png'");
    const route = readFileSync(join(__dirname, '../../server/routes/tile_proxy.ts'), 'utf-8');
    expect(route).toContain('osm');
  });

  it('锁4（B2684）：leaflet.css 静态导入在位（瓦片溢出/marker 缺失修复锚）', () => {
    expect(src).toContain("import \"leaflet/dist/leaflet.css\"");
  });
});
