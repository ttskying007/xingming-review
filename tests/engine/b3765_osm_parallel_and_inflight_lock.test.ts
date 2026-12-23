/**
 * B3765 — 两段 OSM 网络等待原本是**串行**的，而且是**同一份数据查两遍**
 *
 * 实测（冷启动，bbox 34.305/109.315, 2km）：`earlyWaterMs 6,574ms` + `osmMs 5,996ms`
 * ≈ 12.6s 全在网络，地形计算只有 934ms。
 *  - 「3.5 水系禁区（寻龙前）」等完才发起「6.5 OSM 扇出（评分前）」，两段互不依赖；
 *  - 两段的水体查询**中心/半径完全相同**，但 `OSM_CACHE` 只在完成后写入 → 并发时各发一遍。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC_YIN = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/index.ts'), 'utf8');
const SRC_DEM = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/dem_client.ts'), 'utf8');

describe('B3765 OSM 扇出与寻龙并发', () => {
  it('锁1（源码）：扇出在「3.5 水系禁区」之前发起，并在原位置 await', () => {
    const fanoutIdx = SRC_YIN.indexOf('const __osmFanout: Promise<void> = (async () => {');
    const earlyIdx = SRC_YIN.indexOf('// 3.5 龙脉重构 P0-1');
    const awaitIdx = SRC_YIN.indexOf('  await __osmFanout;');
    expect(fanoutIdx).toBeGreaterThan(0);
    expect(earlyIdx).toBeGreaterThan(fanoutIdx);      // 先发起
    expect(awaitIdx).toBeGreaterThan(earlyIdx);       // 后等待
    expect(SRC_YIN.indexOf('phaseTimings.osmMs = phaseTimings.wall;')).toBeGreaterThan(awaitIdx);
  });

  it('锁1b（源码）：并发后 analysisMs 不再用减法 + 显式标出分项可重叠', () => {
    // 减法版会在重叠时恒 0（"评估穴位不用时间"），比没有这个字段更误导
    expect(SRC_YIN).not.toContain('phaseTimings.demMs - phaseTimings.terrainMs - phaseTimings.osmMs');
    expect(SRC_YIN).toContain('phaseTimings.analysisMs = Math.max(0, Date.now() - __tAnalysisStart)');
    expect(SRC_YIN).toContain('overlapFanout: true');
  });
});

describe('B3765 同 key 在飞去重', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('锁2（源码）：三个取数函数都有在飞去重包装', () => {
    for (const fn of ['fetchOSMWaterBodies', 'fetchOSMRoads', 'fetchOSMBridgesTowers']) {
      expect(SRC_DEM).toContain(`const running = ${fn}_uncached(lat, lng, radius);`);
      expect(SRC_DEM).toContain(`async function ${fn}_uncached(`);
    }
    expect(SRC_DEM).toContain('OSM_INFLIGHT.get(inflightKey)');
  });

  it('锁3（行为）：并发两次相同水体查询 → 只发一次网络请求，结果同一份', async () => {
    const { fetchOSMWaterBodies, clearOsmInflightForTest } = await import('../../src/engine/fengshui/dem_client');
    clearOsmInflightForTest();
    let calls = 0;
    const body = {
      elements: [{
        type: 'way', id: 42, tags: { natural: 'water', name: '测试湖' },
        geometry: [{ lat: 34.380, lon: 109.278 }, { lat: 34.381, lon: 109.279 }],
      }],
    };
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 120)); // 让两次调用真的重叠
      return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    const [a, b] = await Promise.all([
      fetchOSMWaterBodies(34.3801, 109.2785, 2000),
      fetchOSMWaterBodies(34.3801, 109.2785, 2000),
    ]);
    expect(calls).toBe(1);                 // 修复前 = 2
    expect(a).toEqual(b);
    expect(Array.isArray(a) && a.length).toBeGreaterThan(0);
  });
});
