/**
 * B4450 —— 瓦片坐标系**按源分别换算**：这是"地图对齐"的关键不变量（此前无人锁）
 *
 * 背景（用户重点「地图的准确性」）：几何（DEM/OSM/龙脉）全是 **WGS84**，而卫星底图存在两套坐标系：
 *   · **高德 / 腾讯** = GCJ-02（国内偏移约 465m ≈ z17 两块瓦片）；
 *   · **Esri / 天地图** = WGS84。
 *
 * 正确做法（B3772 实现）：**只对 GCJ 源**把索引换算到 GCJ 网格，WGS 源用原索引。
 * 这样两类源的画面都落在"以 P 为中心"的那块地上，残差 ≤ 半个瓦片；
 * **若统一加偏移或统一不加**，则其中一类会整体错位 ~465m。
 *
 * 本批实测（2026-11-13）：
 *  · `/api/health.tiles.byLayer.satellite.byUpstream` = `{webst01.is.autonavi.com: 3}` ⇒ 卫星层确实由**高德**供图；
 *  · 取 z17 西安钟楼（34.2610,108.9423）WGS 索引瓦片，画面**正是钟楼环岛**（存 `_tmp_b4450_zhonglou_wgs_*.jpg`）
 *    ⇒ 换算后画面与 WGS 坐标对齐（不是"整体挪了 465m"）。
 *  · GCJ 坐标（34.259413,108.946956）对应瓦片索引相差 (2,1) 块 —— 与 465m ≈ 2 块吻合。
 *
 * 判据：
 *  ① 高德/腾讯 builder 使用换算后的索引；Esri/天地图/OSM 使用**原始**索引；
 *  ② `gcjTileIndexForWgs84` 在境内返回 `shifted:true` 且索引位移与偏移量同量级；
 *  ③ 境外（偏移为 0）返回 `shifted:false` 且索引不变；
 *  ④ **反证**：把 Esri 也改成 GCJ 索引 ⇒ 该类源会整体错位约 1–2 块（断言源码里 Esri 必须用 x/y）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gcjTileIndexForWgs84, gcjOffsetMeters, wgs84ToGcj02 } from '../../server/tile_datum.ts';

const SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');

describe('B4450 瓦片坐标系按源换算', () => {
  it('① 高德/腾讯用 GCJ 索引；Esri/天地图/OSM 用原始索引', () => {
    // 换算只做一次，四个 builder 分别取用
    expect(SRC).toContain('const gcj = gcjTileIndexForWgs84(z, x, y);');
    expect(SRC).toContain('const amapSt = () => amapStreetUrls(z, gcj.x, gcj.y);');
    expect(SRC).toContain('const tencentSt = () => tencentStreetUrls(z, gcj.x, gcj.y);');
    expect(SRC).toContain('const amapSat = () => amapSatUrls(z, gcj.x, gcj.y);');
    // WGS 源必须用 x/y（不许被顺手改成 gcj.x/gcj.y）
    expect(SRC).toContain('esriSat = () => [`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`]');
    expect(SRC).toContain("const tiandituSat = () => tiandituUrls('img_w', z, x, y);");
    expect(SRC).toContain('${z}/${x}/${y}.png');
  });

  it('② 境内换算：shifted:true，索引位移与 465m 同量级', () => {
    const z = 17, lat = 34.2610, lng = 108.9423, n = 2 ** z;
    const x = Math.floor((lng + 180) / 360 * n);
    const y = Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
    const r = gcjTileIndexForWgs84(z, x, y);
    expect(r.shifted).toBe(true);
    const off = gcjOffsetMeters(lng, lat);
    // 瓦片边长（米）：z17 在 34°N ≈ 253m
    const tileM = 156543.03392 * Math.cos(lat * Math.PI / 180) / n;
    const dxTiles = Math.abs(r.x - x), dyTiles = Math.abs(r.y - y);
    expect(dxTiles + dyTiles).toBeGreaterThanOrEqual(1); // 至少挪 1 块
    expect(dxTiles * tileM).toBeLessThanOrEqual(Math.abs(off.dEast) + tileM * 2);
    // 钟楼实测：索引相差 (2,1)
    expect(dxTiles).toBeGreaterThanOrEqual(1);
  });

  it('③ 境外不换算（偏移 0 ⇒ shifted:false，索引不变）', () => {
    const z = 16, lat = 48.8584, lng = 2.2945; // 埃菲尔铁塔
    const n = 2 ** z;
    const x = Math.floor((lng + 180) / 360 * n);
    const y = Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
    const r = gcjTileIndexForWgs84(z, x, y);
    expect(r.shifted).toBe(false);
    expect([r.x, r.y]).toEqual([x, y]);
    expect(gcjOffsetMeters(lng, lat).total).toBe(0);
  });

  it('④ 反证：Esri 若被改成 GCJ 索引就会整体错位（源码锁）', () => {
    // 断言 Esri 行内**不**出现 gcj 变量
    const esriLine = SRC.split('\n').find((l) => l.includes('arcgisonline.com')) ?? '';
    expect(esriLine).not.toContain('gcj.');
    // 而高德卫星行必须出现
    // 按 `const amapSat` 取行（函数定义行也含 amapSatUrls）
    const amapLine = SRC.split(String.fromCharCode(10)).find((l) => l.includes('const amapSat')) ?? '';
    expect(amapLine).toContain('gcj.');
  });

  it('⑤ 换算自洽：GCJ 坐标回代后仍落在同一 GCJ 网格（幂等）', () => {
    const lat = 34.3814, lng = 109.2542;
    const g = wgs84ToGcj02(lng, lat);
    const z = 17, n = 2 ** z;
    const tileOf = (la: number, ln: number) => [
      Math.floor((ln + 180) / 360 * n),
      Math.floor((1 - Math.log(Math.tan(la * Math.PI / 180) + 1 / Math.cos(la * Math.PI / 180)) / Math.PI) / 2 * n),
    ];
    const tWgs = tileOf(lat, lng);
    const tGcj = tileOf(g.lat, g.lng);
    const converted = gcjTileIndexForWgs84(z, tWgs[0], tWgs[1]);
    // 换算结果应与"直接对 GCJ 坐标求索引"一致（±1 块容许取整差异）
    expect(Math.abs(converted.x - tGcj[0])).toBeLessThanOrEqual(1);
    expect(Math.abs(converted.y - tGcj[1])).toBeLessThanOrEqual(1);
  });
});
