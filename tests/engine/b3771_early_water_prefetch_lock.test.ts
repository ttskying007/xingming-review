/**
 * B3771 — 预取已经把水体给我了，就别再查一遍
 *
 * B3770 之后实测：客户端预取把 `osmWaterBodies` 送进来，6.5 扇出走 prefetch（`osmMs=0`），
 * 但「3.5 水系禁区」仍按老逻辑自己发一次 Overpass → `earlyWaterMs 2,957ms` 白等。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const YIN = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/index.ts'), 'utf8');

describe('B3771 水系禁区复用预取', () => {
  it('锁1（源码）：带字段就用预取，未带字段才自己取', () => {
    expect(YIN).toContain('const prefetchedWater = prefetched?.osmWaterBodies;');
    expect(YIN).toContain("earlyWaterSource = 'prefetched';");
    expect(YIN).toContain("let earlyWaterSource: 'prefetched' | 'network' | 'skipped' = 'network';");
    // 反证：预取分支里不许再出现那次 fetch
    const i = YIN.indexOf("if (prefetchedWater !== undefined) {");
    const j = YIN.indexOf('} else {', i);
    expect(i).toBeGreaterThan(0);
    expect(YIN.slice(i, j)).not.toContain('fetchOSMWaterBodies');
  });

  it('锁2（源码）：来源写进报告（earlyWaterSource），避免"0ms"被读成"查得特别快"', () => {
    expect(YIN).toContain('phaseTimings.earlyWaterSource = earlyWaterSource;');
    expect(YIN).toContain('earlyWaterSource: string;');
    expect(YIN).toContain("earlyWaterSource: 'network',");
  });

  it('锁3（行为）：带 osmWaterBodies 的快照 → earlyWaterMs 接近 0 且来源是 prefetched', async () => {
    const { analyzeYinHouse } = await import('../../src/engine/fengshui/yin/index.ts');
    const water = [{
      name: '测试河', type: 'river' as const, distance: 300,
      coordinates: [[109.276, 34.378], [109.277, 34.379]] as Array<[number, number]>,
    }];
    const report = await analyzeYinHouse(
      { latitude: 34.38, longitude: 109.27, radiusKm: 2, schools: ['xingshi'] } as never,
      undefined,
      undefined,
      { osmWaterBodies: water, osmRoads: [], osmBridges: [], osmTowers: [], osmRailways: [], satelliteCtx: null },
    );
    const t = (report.results[0].details as { osmTimings?: Record<string, unknown> }).osmTimings!;
    expect(t.earlyWaterSource).toBe('prefetched');
    expect(Number(t.earlyWaterMs)).toBeLessThan(500);   // 没走网络
  }, 180000);
});
