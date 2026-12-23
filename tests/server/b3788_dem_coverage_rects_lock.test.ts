/**
 * B3788 — 「缺块」要能说出位置，且**不能被缓存洗白**
 *
 * 三处缺陷：
 * ① 预算耗尽的瓦片只置 `partial` 就 return，没进 `failedTiles` ⇒ `coverage.complete` 仍是 true
 *    （`tilesOk < tilesTotal` 却报"完整"），客户端一句提示都拿不到；
 * ② 响应只有计数没有位置 ⇒ 3D 无法指出"洞在哪"；
 * ③ **缓存命中响应完全没有 `coverage`** ⇒ 第一次说缺块、第二次（命中）说完整，
 *    越复用越乐观（B3767 同款：复用数据不连降级状态一起复用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tileKeyBbox, coverageRectsFor, rectGridToRequest, tileKeyIntersectsBbox } from '../../server/routes/dem_proxy';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server/routes/dem_proxy.ts'), 'utf8');

describe('B3788 缺块坐标与缓存诚实化', () => {
  it('锁1：瓦片 key ↔ bbox 互逆（南半球/西半球也要对）', () => {
    expect(tileKeyBbox('Copernicus_DSM_COG_30_N34_00_E109_00_DEM')).toEqual([109, 34, 110, 35]);
    // 实测上游 COG：S25 → [-25,-24]；W070 → [-70,-69]；S25/W070 组合 → [-70,-25,-69,-24]
    expect(tileKeyBbox('Copernicus_DSM_COG_30_S25_00_W070_00_DEM')).toEqual([-70, -25, -69, -24]);
    expect(tileKeyBbox('garbage')).toBeNull();
  });

  it('锁1b：不变量——tileKeyFor(点) 生成的度带必须被判为"覆盖该点"（南/西半球也要）', async () => {
    const mod = await import('../../server/routes/dem_proxy');
    const anyMod = mod as unknown as { tileKeyFor?: (lat: number, lng: number) => string | null };
    // tileKeyFor 未导出时退化为等效公式校验（保持锁可跑，不因导出面变化而失效）
    const keyFor = anyMod.tileKeyFor ?? ((lat: number, lng: number) => {
      const la = Math.floor(lat), ln = Math.floor(lng);
      const band = (n: number, pos: string, neg: string) => `${n >= 0 ? pos : neg}${String(Math.abs(n)).padStart(3, '0')}_00`;
      return `X_${la >= 0 ? 'N' : 'S'}${String(Math.abs(la)).padStart(2, '0')}_00_${band(ln, 'E', 'W')}_DEM`;
    });
    const eps = 0.01;
    const pts: Array<[number, number]> = [
      [34.38, 109.27], [-25.5, 134.2], [-25.5, -70.4], [25.5, -103.5], [-0.3, -0.7], [45.9, 12.4],
    ];
    for (const [lat, lng] of pts) {
      const k = keyFor(lat, lng)!;
      const bb: [number, number, number, number] = [lng - eps, lat - eps, lng + eps, lat + eps];
      expect(tileKeyIntersectsBbox(k, bb), `key=${k} 应覆盖 (${lat},${lng})`).toBe(true);
    }
  });

  it('锁2：缺块矩形归一化到请求 bbox，且只保留相交的部分', () => {
    const bbox: [number, number, number, number] = [109.27, 34.37, 109.30, 34.40];
    const rects = coverageRectsFor(
      [
        'Copernicus_DSM_COG_30_N34_00_E109_00_DEM', // 整块包含请求区域 → 裁成 [0,0,1,1]
        'Copernicus_DSM_COG_30_N35_00_E109_00_DEM', // 不相交 → 丢弃
        'Copernicus_DSM_COG_30_N34_00_E110_00_DEM', // 不相交 → 丢弃
      ],
      bbox,
    );
    expect(rects).toHaveLength(1);
    expect(rects[0]).toEqual([0, 0, 1, 1]);
    // 全部落在 0..1 内（3D 直接按比例画，不需要再裁剪）
    for (const r of rects) for (const v of r) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1);
  });

  it('锁3：缓存空间的 rect 能换算到请求空间（命中时用）', () => {
    const grid: [number, number, number, number] = [109, 34, 110, 35];
    const req: [number, number, number, number] = [109.4, 34.4, 109.6, 34.6];
    const out = rectGridToRequest([0, 0, 1, 1], grid, req);
    expect(out).toEqual([0, 0, 1, 1]); // 整块缺 → 请求区域全是缺
    const half = rectGridToRequest([0, 0, 0.5, 1], grid, req); // 西半块缺（109..109.5）
    expect(half).toEqual([0, 0, 0.5, 1]); // 请求区 109.4..109.6 只有 109.4..109.5 落在缺块里
    const outside = rectGridToRequest([0.6, 0.6, 0.65, 0.65], grid, req); // 完全在请求区外
    expect(outside).toBeNull();
  });

  it('锁4：预算耗尽跳过的瓦片必须进 failedTiles/timedOutTiles（不许被算成成功）', () => {
    expect(SRC).toContain('timedOutTiles.push(tileKey);');
    expect(SRC).toContain('for (const k of tileKeyList.slice(i)) { timedOutTiles.push(k); failedTiles.push(k); }');
    // complete 的判据必须是「实际取到数」，不是「失败名单为空」
    expect(SRC).toContain('complete: gridCoverage.failed === 0,');
  });

  it('锁5：缓存落盘带 coverage，命中响应把它一起返回（且换算 bbox 空间）', () => {
    expect(SRC).toContain('coverage?: {');
    expect(SRC).toContain('emptyWindow?: number; rects: number[][]; keys?: string[];');
    expect(SRC).toContain('...(gridCoverage.failed > 0 ? { coverage: gridCoverage } : {}),');
    const hit = SRC.slice(SRC.indexOf('const cached = loadDemCache(key);'), SRC.indexOf("cache: 'hit',"));
    expect(hit).toContain('const cachedCov = cached.coverage;');
    expect(hit).toContain('rectGridToRequest(r, cached.bbox, [west, south, east, north])');
    expect(hit).toContain('complete: cachedCov.failed === 0,');
  });

  it('锁6：客户端把 failedRects/timedOut 带进 partialCoverage（否则 3D 无从画）', () => {
    const client = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/dem_client.ts'), 'utf8');
    expect(client).toContain('...(Array.isArray(cov.failedRects) ? { failedRects: cov.failedRects as number[][] } : {}),');
    expect(client).toContain('预算超时跳过');
  });

  it('锁6b（行为）：服务端给出 failedRects/timedOut 时，客户端必须原样带进 partialCoverage', async () => {
    const { fetchTerrainData } = await import('../../src/engine/fengshui/dem_client');
    const { vi } = await import('vitest');
    vi.stubGlobal('fetch', async (url: unknown) => {
      const u = String(url);
      if (u.includes('/api/dem/copernicus')) {
        const q = new URL(u).searchParams;
        const W = Number(q.get('width')) || 30;
        const H = Number(q.get('height')) || 30;
        const elevations = Array.from({ length: W * H }, (_, i) => (i % 7 === 0 ? null : 500 + (i % 5)));
        return new Response(JSON.stringify({
          ok: true, width: W, height: H, resolution: 30, elevations,
          coverage: {
            tilesOk: 3, tilesTotal: 5, failed: 2, complete: false, timedOut: 1,
            failedRects: [[0, 0, 0.5, 0.4], [0.5, 0.6, 1, 1]],
          },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('null', { status: 500 });
    });
    try {
      const grid = await fetchTerrainData([109.2, 34.3, 109.3, 34.4], { resolution: 30, source: 'copernicus', fuse: false, gridSize: 'standard' });
      const pc = grid!.metadata!.partialCoverage!;
      expect(pc.failedRects).toEqual([[0, 0, 0.5, 0.4], [0.5, 0.6, 1, 1]]);
      expect(pc.timedOut).toBe(1);
      expect(String(grid!.metadata!.warning)).toContain('预算超时跳过 1 块');
    } finally {
      vi.unstubAllGlobals();
    }
  }, 60000);

  it('锁6c（行为·纯函数）：缺块矩形 → 细分网格的几何量正确（6×6=36 格/块，退化与越界被丢）', async () => {
    const { coverageGapCellsPure } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    const bbox: [number, number, number, number] = [109.27, 34.37, 109.30, 34.40];
    const cells = coverageGapCellsPure([[0, 0, 0.5, 0.5], [0.5, 0.5, 1, 1]], bbox, 6);
    expect(cells).toHaveLength(72); // 2 块 × 36 格
    // 每格四角都在 bbox 内，且顺序 c00→c10→c11→c01（经度递增/纬度递增）
    for (const [c00, c10, c11, c01] of cells) {
      for (const [lat, lng] of [c00, c10, c11, c01]) {
        expect(lat).toBeGreaterThanOrEqual(34.37 - 1e-9);
        expect(lat).toBeLessThanOrEqual(34.40 + 1e-9);
        expect(lng).toBeGreaterThanOrEqual(109.27 - 1e-9);
        expect(lng).toBeLessThanOrEqual(109.30 + 1e-9);
      }
      expect(c10[1]).toBeGreaterThan(c00[1]);
      expect(c11[0]).toBeGreaterThan(c00[0]);
      expect(c01[1]).toBeLessThan(c11[1]);
    }
    // 退化（宽 0）与越界（负数）不产生格子；越界被夹到边界后照常画
    expect(coverageGapCellsPure([[0.5, 0.5, 0.5, 0.8]], bbox)).toHaveLength(0);
    expect(coverageGapCellsPure([[-1, -1, 0.1, 0.1]], bbox)).toHaveLength(36);
    expect(coverageGapCellsPure([], bbox)).toHaveLength(0);
  });

  it('锁7：3D 引擎按 failedRects 铺贴地高亮面，且重建幂等（先清旧批）', () => {
    const eng = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');
    expect(eng).toContain("this.safeBuild('coverageGaps', () => this.buildCoverageGaps());");
    expect(eng).toContain("if (c.userData?.type !== 'coverage_gap_batch') continue;");
    expect(eng).toContain("mesh.userData = { type: 'coverage_gap_batch', rects: drawn };");
    expect(eng).toContain('public coverageGapRects = 0;');
    expect(eng).toContain('const cells = this.coverageGapCells(rects, 6);');
  });
});
