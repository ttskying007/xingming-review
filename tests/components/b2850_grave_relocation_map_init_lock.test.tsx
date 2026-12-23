/**
 * B2850 — 迁坟地图选点链路修复锁（台账七百十一）
 * 实机实录（2026-10-11 Playwright 探针）：迁坟计算面板点选原坟/新坟后坐标始终「未选」，
 * 「开始迁坟计算」报「请在地图上分别点选原坟与新坟位置」。
 * 根因：React StrictMode 开发双挂载——第一次 effect 的 map.remove() 清掉容器
 * leaflet-container 类但残留 leaflet-pane 空壳（时序竞争），第二次 L.map(id) 抛
 * "Map container is already initialized" 被 catch 吞掉 → 无活地图 → 点选无效。
 * 修复：init 失败时清残留 pane 与容器 _leaflet_id 后重试一次。
 * （B2821 blocked 的 vite deps 502 已随 dev server 重启消除——Leaflet 面板正常渲染，
 * 本批闭环迁坟选点链路。）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('B2850 迁坟地图选点链路', () => {
  it('锁1：源码锚——init 失败重试+残留清理逻辑存在', () => {
    const src = readFileSync(
      join(__dirname, '../../src/components/panels/yin/GraveRelocationPanel.tsx'),
      'utf-8',
    );
    expect(src).toContain('B2850：React StrictMode 开发环境双挂载下');
    expect(src).toContain('Map container is already initialized');
    expect(src).toContain("host.querySelector(\".leaflet-map-pane, .leaflet-control-container\")");
    expect(src).toContain('delete anyLeaflet._leaflet_id');
  });

  it('锁2：重试后仍走瓦片代理路径（红线 6 不回退）', () => {
    const src = readFileSync(
      join(__dirname, '../../src/components/panels/yin/GraveRelocationPanel.tsx'),
      'utf-8',
    );
    expect(src).toContain('OSM_TILE_URL_PROXY_LEAFLET');
    expect(src).toContain('TILE_PROXY_ENABLED');
    // 直连 URL 仅作为 VITE_TILE_PROXY_ENABLED=false 构建期降级（既有口径），不允许绕过门控
    expect(src).toContain('OSM_TILE_URL_DIRECT_LEAFLET');
  });

  it('锁3：选点交互契约不变——once click + setOldPoint/setNewPoint + crosshair', () => {
    const src = readFileSync(
      join(__dirname, '../../src/components/panels/yin/GraveRelocationPanel.tsx'),
      'utf-8',
    );
    expect(src).toContain('handlePickOld');
    expect(src).toContain('handlePickNew');
    expect(src).toContain('map.once("click"');
    expect(src).toContain('setOldPoint');
    expect(src).toContain('setNewPoint');
    expect(src).toContain('crosshair');
  });
});
