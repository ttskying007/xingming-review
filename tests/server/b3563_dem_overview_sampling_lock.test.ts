import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bilinearFromTile } from '../../server/routes/dem_proxy';

/**
 * B3563 — DEM 粗层读取（overview）采样正确性 + **默认关闭**的口径锁
 *
 * 由来（日志窗 10-20~10-23）：真实用户最慢请求全是 `/api/dem/copernicus`——
 * 0.6–0.9° 的 bbox 配 176×176/205×117 网格（地面分辨率 ~325–450m），实测 **77s（200）/ 93s（502）**。
 * 原实现按 30m 全分辨率读窗口再降采样，看起来"纯浪费"，于是做了粗层预判读取并实测：
 *   全分辨率 9.43s / 均值 1123.1m  vs  粗层 8.17s / 均值 1122.5m
 *   → 只快 **1.15×**，而逐点差 **均值 39.6m / 最大 286m**。
 * 结论：慢是**出站带宽/抖动**主导，不是像素量；用 40m 级高程误差换 15% 时延不划算 →
 * **默认关闭**（`DEM_OVERVIEW_MIN_RES_MIN=0`），开关留给带宽受限部署。
 *
 * 采样几何说明：真实瓦片是 3600×3600（`TILE_PX`），所以小窗口测试必须把窗口**放在瓦片角落**
 * （fx/fy 很小）才能落在 w×h 之内；`ox/oy` 是窗口起点。
 */
const TILE_PX = 3600;
const geo = (lat: number, lng: number) => ({ fx: lng * TILE_PX, fy: (1 - lat) * TILE_PX });

/** 4×4 窗口，值 = 行*10 + 列；放在瓦片左上角（ox=oy=3） */
const mkTile = (pxStep?: number) => ({
  data: Float32Array.from({ length: 16 }, (_, i) => Math.floor(i / 4) * 10 + (i % 4)) as Float32Array,
  w: 4, h: 4, ox: 3, oy: 3, minLat: 0, minLng: 0, pxStep,
});

/** 旧实现（B3563 之前的公式，含 TILE_PX 边界 clamp）——用于等价性对照 */
const legacy = (tile: ReturnType<typeof mkTile>, lat: number, lng: number) => {
  const { data, w, h, ox, oy, minLat, minLng } = tile;
  const fx = (lng - minLng) / 1 * TILE_PX;
  const fy = (minLat + 1 - lat) / 1 * TILE_PX;
  const fx0 = Math.floor(fx), fy0 = Math.floor(fy);
  const dx = fx - fx0, dy = fy - fy0;
  const xa = Math.max(0, Math.min(TILE_PX - 1, fx0));
  const ya = Math.max(0, Math.min(TILE_PX - 1, fy0));
  const xb = Math.min(TILE_PX - 1, xa + 1);
  const yb = Math.min(TILE_PX - 1, ya + 1);
  const ixA = xa - ox, iyA = ya - oy, ixB = xb - ox, iyB = yb - oy;
  if (ixA < 0 || iyA < 0 || ixB >= w || iyB >= h) return null;
  const e00 = data[iyA * w + ixA], e10 = data[iyA * w + ixB];
  const e01 = data[iyB * w + ixA], e11 = data[iyB * w + ixB];
  return e00 * (1 - dx) * (1 - dy) + e10 * dx * (1 - dy) + e01 * (1 - dx) * dy + e11 * dx * dy;
};

describe('B3563 DEM 采样', () => {
  it('锁1：pxStep=1（默认全分辨率）与旧公式逐位等价', () => {
    const tile = mkTile();
    let compared = 0;
    // 窗口覆盖 fx,fy ∈ [3.0, 5.9]（gx ∈ [0, 2.9]）→ 落在 4×4 窗口内
    for (let i = 0; i <= 30; i++) {
      for (let j = 0; j <= 30; j++) {
        const fx = 3.0 + i * 0.1;
        const fy = 3.0 + j * 0.1;
        const lng = fx / TILE_PX;
        const lat = 1 - fy / TILE_PX;
        expect(bilinearFromTile(tile, lat, lng)).toBe(legacy(tile, lat, lng));
        compared++;
      }
    }
    expect(compared).toBe(961);
  });

  it('锁2：pxStep=2 时索引按粗网格缩放（同一点取到不同像素）', () => {
    const full = mkTile(1);
    const coarse = mkTile(2);
    // fx=fy=3.8 → 全分辨率 gx=0.8（索引 0/1）；粗层 gx=(3.8-3)/2=0.4（索引 0/1 但权重不同）
    const { lat, lng } = { lat: 1 - 3.8 / TILE_PX, lng: 3.8 / TILE_PX };
    const a = bilinearFromTile(full, lat, lng)!;
    const b = bilinearFromTile(coarse, lat, lng)!;
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a).not.toBe(b);
    // 粗网格把"原生 2 像素"当一个：fx=5.8 → gx=(5.8-3)/2=1.4（仍在 w=4 内）；fx=11.8 → gx=4.4 → 越界
    expect(bilinearFromTile(coarse, 1 - 5.8 / TILE_PX, 5.8 / TILE_PX)).not.toBeNull();
    expect(bilinearFromTile(coarse, 1 - 11.8 / TILE_PX, 11.8 / TILE_PX)).toBeNull();
  });

  it('锁3：窗口外返回 null（两种 step 一致）', () => {
    const full = mkTile(1);
    const coarse = mkTile(2);
    // 瓦片中部：fx=fy=1800 → 远在窗口之外
    expect(bilinearFromTile(full, 1 - 1800 / TILE_PX, 1800 / TILE_PX)).toBeNull();
    expect(bilinearFromTile(coarse, 1 - 1800 / TILE_PX, 1800 / TILE_PX)).toBeNull();
  });

  it('锁4：源码口径 —— 默认阈值 0（不预判），只有超时兜底才标 degraded', () => {
    const src = readFileSync('server/routes/dem_proxy.ts', 'utf8');
    expect(src).toContain('process.env.DEM_OVERVIEW_MIN_RES_M ?? 0');
    expect(src).toContain('const preferOverview = overviewMinRes > 0 && resolution >= overviewMinRes;');
    // 预判路径把倍率传给 readOverview（粗层）；兜底路径不传（保持原生输出尺寸，B2455 语义不变）
    expect(src).toContain('if (preferOverview && await readOverview(Math.max(2, Math.floor(resolution / 30))))');
    expect(src).toContain('overview: usedOverview || undefined');
    // B3604：瓦片读取体被抽成 `loadTile()`（有界并发），循环里的 `continue` 变成函数里的 `return`
    /**
     * B4417 按能力迁移：兜底路径多了 `overviewFallback = true`（"只拿到概览层"要能与
     * "网格上限缩放"区分开，客户端据此换源）。本锁本意不变：**兜底路径必须标 degraded**。
     */
    expect(src).toMatch(/if \(await readOverview\(\)\) \{ degraded = true; overviewFallback = true; (continue|return); \}/);
    // 兜底时不降采样（step 默认 1 → ow/oh = 原生窗口）
    expect(src).toContain('const ow = step > 1 ? Math.max(2, Math.round((x1 - x0) / step)) : (x1 - x0);');
  });
});
