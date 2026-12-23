/**
 * B3777 — 上游瓦片缺块被说成「海洋/极区无数据」（原因说错，且 UI 不显示）
 *
 * 服务端 B3604 起如实回报覆盖率（实测 2° bbox / 并发 3 时 5 块里 2–3 块失败），
 * 客户端却只写一行日志就照单全收，`warning` 还把它解释成「N% 区域为无数据（海洋/极区）」——
 * 这不是源里没有数据，是**我们没取到**。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DEM = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/dem_client.ts'), 'utf8');
const UI = fs.readFileSync(path.join(process.cwd(), 'src/components/panels/yin/YinResultsPanel.tsx'), 'utf8');
const TYPE = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/terrain.ts'), 'utf8');

describe('B3777 缺块如实上报', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('锁1（源码）：DEMMetadata 增 partialCoverage；缺块时 degraded 必为 true', () => {
    // B3788：类型扩了 timedOut / failedRects（缺块位置），字段口径不变
    expect(TYPE).toContain('partialCoverage?: {');
    expect(TYPE).toContain('tilesOk: number; tilesTotal: number; failed: number;');
    expect(DEM).toContain('degraded: validRate < 0.9 || !!partialCoverage');
  });

  it('锁2（源码）：缺块措辞与"源里没有"分开，且不再把缺块说成海洋/极区', () => {
    expect(DEM).toContain('上游瓦片缺块 ${partialCoverage.tilesOk}/${partialCoverage.tilesTotal}');
    // 缺块分支在上，海洋/极区只作为 else 分支
    const i = DEM.indexOf('warning: partialCoverage');
    const j = DEM.indexOf('海洋/极区', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
  });

  it('锁3（源码 + UI）：界面显示缺块；useYinDerived 的类型带上该字段', () => {
    expect(UI).toContain('demInfo.metadata?.partialCoverage');
    expect(UI).toContain('上游瓦片缺块');
    const derived = fs.readFileSync(path.join(process.cwd(), 'src/components/panels/yin/useYinDerived.ts'), 'utf8');
    expect(derived).toContain('partialCoverage?: { tilesOk: number; tilesTotal: number; failed: number; timedOut?: number; failedRects?: number[][] }');
  });

  it('锁4（行为）：服务端回报 coverage.complete=false 时，metadata 带缺块信息与正确措辞', async () => {
    const { fetchTerrainData } = await import('../../src/engine/fengshui/dem_client');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const u = String(url);
      if (u.includes('/api/dem/copernicus')) {
        // 宽高必须与**请求**一致（客户端按请求 W/H 校验 elevations 长度）
        const q = new URL(u).searchParams;
        const W = Number(q.get('width')) || 30;
        const H = Number(q.get('height')) || 30;
        const elevations = Array.from({ length: W * H }, (_, i) => (i % 7 === 0 ? null : 500 + (i % 5)));
        return new Response(JSON.stringify({
          ok: true, width: W, height: H, resolution: 30, elevations,
          coverage: { tilesOk: 3, tilesTotal: 5, failed: 2, complete: false },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('null', { status: 500 });
    }));
    const grid = await fetchTerrainData([109.2, 34.3, 109.3, 34.4], { resolution: 30, source: 'copernicus', fuse: false, gridSize: 'standard' });
    expect(grid).toBeTruthy();
    const m = grid!.metadata!;
    expect(m.partialCoverage).toEqual({ tilesOk: 3, tilesTotal: 5, failed: 2 });
    expect(m.degraded).toBe(true);
    expect(String(m.warning)).toContain('上游瓦片缺块');
    expect(String(m.warning)).not.toContain('海洋');
  }, 60000);
});
