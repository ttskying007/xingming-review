/**
 * B3772 — 高德/腾讯瓦片是 GCJ-02，我们的几何是 WGS84（国内系统偏移 ~500m）
 *
 * 由来：卫星上游链国内是「高德 → 天地图 → Esri」，实测高德最快（0.49s vs Esri 1.98s）
 * ⇒ 3D 贴图/2D 底图主要吃**高德 GCJ-02**，而 DEM（Copernicus）/OSM/龙脉几何全是 **WGS84**。
 * 实测偏移：秦始皇陵 dE=+465m dN=-152m（合计 490m），z17 单块瓦片边长约 252m ⇒ 差近 2 块瓦片。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  isOutOfChina, wgs84ToGcj02, gcj02ToWgs84, lngLatToTile, tileCenterLngLat,
  gcjTileIndexForWgs84, gcjOffsetMeters,
} from '../../server/tile_datum';

// 缓存隔离：否则真实磁盘瓦片会让行为锁直接走 disk 命中（实测踩过）
import os from 'node:os';
const TMP_TILE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b3772-tiles-'));
process.env.TILE_PROXY_CACHE_DIR = TMP_TILE_DIR;

describe('B3772 GCJ-02 换算', () => {
  it('锁1：境外原样返回（GCJ-02 只在中国生效）', () => {
    for (const [lng, lat] of [[139.7671, 35.6812], [-0.1276, 51.5072], [-74.006, 40.7128]] as const) {
      expect(isOutOfChina(lng, lat)).toBe(true);
      expect(wgs84ToGcj02(lng, lat)).toEqual({ lng, lat });
      expect(gcj02ToWgs84(lng, lat)).toEqual({ lng, lat });
    }
  });

  it('锁2：西安/北京偏移量级与方向符合标准算法（东向为主，490–560m）', () => {
    const xa = gcjOffsetMeters(109.26856, 34.386815);   // 秦始皇陵
    expect(xa.dEast).toBeGreaterThan(400);
    expect(xa.dEast).toBeLessThan(520);
    expect(xa.dNorth).toBeLessThan(0);                  // 西安这段偏南
    expect(xa.total).toBeGreaterThan(450);
    expect(xa.total).toBeLessThan(520);

    const bj = gcjOffsetMeters(116.391275, 39.907260);  // 天安门
    expect(bj.total).toBeGreaterThan(500);
    expect(bj.total).toBeLessThan(600);
    expect(bj.dEast).toBeGreaterThan(0);
  });

  it('锁3：往返精度（GCJ→WGS 迭代收敛到 1e-6 度内）', () => {
    const g = wgs84ToGcj02(109.26856, 34.386815);
    const back = gcj02ToWgs84(g.lng, g.lat);
    expect(Math.abs(back.lng - 109.26856)).toBeLessThan(1e-6);
    expect(Math.abs(back.lat - 34.386815)).toBeLessThan(1e-6);
  });

  it('锁4：瓦片换算后的瓦片确实覆盖该点的 GCJ 坐标（这是修复的判据）', () => {
    const z = 17;
    const w = lngLatToTile(109.26856, 34.386815, z);
    const shifted = gcjTileIndexForWgs84(z, w.x, w.y);
    expect(shifted.shifted).toBe(true);
    // z17 一块 ≈252m，490m 偏移 ⇒ x 差约 2 块、y 差约 1 块
    expect(Math.abs(shifted.x - w.x)).toBeGreaterThanOrEqual(1);
    // 换算后的瓦片 bbox 必须包含 GCJ 坐标
    const g = wgs84ToGcj02(109.26856, 34.386815);
    const t = lngLatToTile(g.lng, g.lat, z);
    expect(shifted).toEqual({ x: t.x, y: t.y, shifted: true });
    const c = tileCenterLngLat(t.x, t.y, z);
    expect(Math.abs(c.lng - g.lng)).toBeLessThan(0.01);
    expect(Math.abs(c.lat - g.lat)).toBeLessThan(0.01);
  });

  it('锁5：境外瓦片不换算（如东京 z15）', () => {
    const w = lngLatToTile(139.7671, 35.6812, 15);
    expect(gcjTileIndexForWgs84(15, w.x, w.y)).toEqual({ x: w.x, y: w.y, shifted: false });
  });
});

describe('B3772 代理接线', () => {
  it('锁6（源码）：高德/腾讯用换算索引，Esri/天地图/OSM 保持原索引', () => {
    const src = require('node:fs').readFileSync('server/routes/tile_proxy.ts', 'utf8') as string;
    // B4336c：同一 import 行现在还带 `gcjOffsetMeters`（供 /api/tiles/datum 用）⇒ 锁**能力**：两个符号都在
    expect(src).toContain('gcjTileIndexForWgs84');
    expect(src).toContain('gcjOffsetMeters');
    expect(src).toContain("from '../tile_datum.ts'");
    expect(src).toContain('const gcj = gcjTileIndexForWgs84(z, x, y);');
    expect(src).toContain('const amapSt = () => amapStreetUrls(z, gcj.x, gcj.y);');
    expect(src).toContain('const amapSat = () => amapSatUrls(z, gcj.x, gcj.y);');
    // Esri / 天地图 / OSM 必须是原索引（否则就把 WGS84 源也带偏了）
    expect(src).toContain('World_Imagery/MapServer/tile/${z}/${y}/${x}');
    expect(src).toContain("tiandituUrls('img_w', z, x, y)");
    expect(src).toContain("`https://${s}.tile.openstreetmap.org/${z}/${x}/${y}.png`");
  });
});

describe('B3772b 缓存口径版本', () => {
  it('锁7（源码）：磁盘/内存缓存键带版本，改坐标系后旧瓦片不被复用', () => {
    const src = require('node:fs').readFileSync('server/routes/tile_proxy.ts', 'utf8') as string;
    expect(src).toContain('const TILE_CACHE_VERSION = 2;');
    expect(src).toContain('`v${TILE_CACHE_VERSION}`, layer');
    expect(src).toContain('const key = `v${TILE_CACHE_VERSION}:${layer}:${z}/${x}/${y}`;');
  });

  it('锁8（行为）：高德拿 GCJ 索引、Esri 拿原索引（分两次请求，避开"先成功者即返回"）', async () => {
    const { setTileOutboundForTest, getTile } = await import('../../server/routes/tile_proxy');
    const { gcjTileIndexForWgs84 } = await import('../../server/tile_datum');
    const z = 17, x = 105319, y = 52188;
    const expected = gcjTileIndexForWgs84(z, x, y);
    const pngBuf = (() => {
      const b = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        Buffer.from([0, 0, 0, 13]), Buffer.from('IHDR', 'latin1'), Buffer.alloc(40),
      ]);
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
    })();

    // ① 只有高德能成功 → 断言它被请求时用的是 GCJ 索引
    const seenA: string[] = [];
    setTileOutboundForTest((async (url: string) => {
      seenA.push(String(url));
      if (String(url).includes('autonavi')) return { ok: true, status: 200, arrayBuffer: async () => pngBuf } as unknown as Response;
      return { ok: false, status: 404 } as unknown as Response;
    }) as never);
    const outA: { upstream?: string } = {};
    await getTile('satellite', z, x, y + 7, outA as never);
    const amapUrl = seenA.find((u) => u.includes('autonavi'));
    expect(amapUrl, `未请求高德：${seenA.join(' | ')}`).toBeTruthy();
    const exp2 = gcjTileIndexForWgs84(z, x, y + 7);
    expect(amapUrl).toContain(`x=${exp2.x}&y=${exp2.y}`);
    expect(amapUrl).not.toContain(`x=${x}&y=${y + 7}`);   // 不许用原索引去要高德
    expect(outA.upstream).toContain('autonavi');

    // ② 只有 Esri 能成功（换一块瓦片避开缓存）→ 断言它仍用 WGS84 原索引
    const seenB: string[] = [];
    setTileOutboundForTest((async (url: string) => {
      seenB.push(String(url));
      if (String(url).includes('arcgisonline')) return { ok: true, status: 200, arrayBuffer: async () => pngBuf } as unknown as Response;
      return { ok: false, status: 404 } as unknown as Response;
    }) as never);
    await getTile('satellite', 15, 26000, 13000);
    const esriUrl = seenB.find((u) => u.includes('arcgisonline'));
    expect(esriUrl).toBeTruthy();
    expect(esriUrl).toContain('/tile/15/13000/26000');
  }, 30000);
});

describe('B3772c 上游归属可回答（我猜"高德在供图"，实测既不匹配高德也不匹配 Esri）', () => {
  it('锁9：tileServeStats 按上游 host 计数，且 serve 日志带 via <host>', () => {
    const src = require('node:fs').readFileSync('server/routes/tile_proxy.ts', 'utf8') as string;
    expect(src).toContain('byUpstream: Record<string, number>');
    expect(src).toContain("counter.byUpstream[hit.upstream] = (counter.byUpstream[hit.upstream] ?? 0) + 1;");
    expect(src).toContain('upstream miss${hit.upstream ? ` via ${hit.upstream}` : \'\'}');
    expect(src).toContain("out.upstream = new URL(url).host");
  });

  it('锁10（行为）：命中的上游 host 能通过 out 回传', async () => {
    const { getTile, setTileOutboundForTest, tileServeStats, resetTileCountersForTest } = await import('../../server/routes/tile_proxy');
    resetTileCountersForTest();
    setTileOutboundForTest((async (url: string) => {
      if (String(url).includes('autonavi')) return { ok: false, status: 404 } as unknown as Response;
      return { ok: true, status: 200, arrayBuffer: async () => (() => { const b = Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]), Buffer.from([0,0,0,13]), Buffer.from('IHDR','latin1'), Buffer.alloc(40)]); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); })() } as unknown as Response;
    }) as never);
    const out: { from?: string; upstream?: string } = {};
    await getTile('satellite', 15, 26000, 13009, out as never);   // 未缓存索引（内存缓存键也是同口径，会命中）
    expect(out.from).toBe('upstream');
    expect(String(out.upstream)).toMatch(/arcgisonline|tianditu|autonavi/);
    expect(out.upstream).not.toContain('autonavi');   // 高德失败 → 归属应落在真正成功的源
    expect(tileServeStats()).toBeTruthy();
  }, 30000);
});
