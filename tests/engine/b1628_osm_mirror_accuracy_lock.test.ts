/**
 * B1628 永久锁：Overpass 镜像准确性治理（osm.ch 假空移除）+出站实测登记
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const GEO_PROXY = readFileSync('server/routes/geo_proxy.ts', 'utf-8');
const GEOFETCH = readFileSync('src/engine/fengshui/geospatial_fetch.ts', 'utf-8');

describe('B1628 Overpass 镜像治理锁', () => {
  it('锁1 服务端镜像列表已移除 osm.ch（假空污染 best-of 竞速）', () => {
    const m = GEO_PROXY.match(/SERVER_OVERPASS_MIRRORS = \[([\s\S]*?)\];/);
    expect(m).toBeTruthy();
    expect(m![1]).not.toContain('overpass.osm.ch');
    expect(m![1]).toContain('overpass-api.de');
  });

  it('锁2 客户端镜像副本同步（geospatial_fetch 同步红线）', () => {
    const m = GEOFETCH.match(/OVERPASS_MIRRORS = \[([\s\S]*?)\];/);
    expect(m).toBeTruthy();
    expect(m![1]).not.toContain('overpass.osm.ch');
  });

  it('锁3 实测记录落锁（20261009 全灭诊断注释在档）', () => {
    expect(GEO_PROXY).toContain('20261009');
    expect(GEO_PROXY).toContain('假空');
    expect(GEOFETCH).toContain('假空');
  });

  it('锁4 高德回退链在档（Overpass 全灭时的降级路径）', () => {
    expect(GEO_PROXY).toContain('amapKeysCache');
    expect(GEO_PROXY).toContain('/api/geo/overpass-proxy');
  });
});
