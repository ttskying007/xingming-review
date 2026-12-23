/**
 * B3769 — 上游死掉之后，每次分析还在为它付 3–8 秒
 *
 * 实测（2026-10-26，`details.osmTimings`）：`ndwi 3,243ms / ndvi 7,662ms`，
 * 而 NDWI/NDVI 上游 `io.biodiversity.ro` **DNS 根本解析不了**（curl exit 6）——
 * 这几秒买到的永远是 null，`satelliteWaterCross` 恒 `unavailable`。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/satellite_index.ts'), 'utf8');

describe('B3769 卫星指数源冷却', () => {
  beforeEach(async () => {
    const mod = await import('../../src/engine/fengshui/yin/satellite_index');
    mod.resetSatelliteSourceHealthForTest();
    mod.clearSatelliteIndexCacheForTests();
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    const mod = await import('../../src/engine/fengshui/yin/satellite_index');
    mod.resetSatelliteSourceHealthForTest();
  });

  it('锁1（源码）：连续失败达阈值才冷却、冷却期直接返回 null、成功后清零', () => {
    expect(SRC).toContain('SAT_SOURCE_FAIL_THRESHOLD');
    expect(SRC).toContain('SAT_INDEX_FAIL_COOLDOWN_MS');
    expect(SRC).toContain('if (satCooldownUntil > Date.now())');
    expect(SRC).toContain('satConsecutiveFailures = 0;');   // 恢复路径必须存在
    // 冷却日志不许是 error 级（否则一次降级就把 verify:prod 打红，B3753 教训）
    expect(SRC).toContain("console.warn(`[satidx] 卫星指数源连续失败");
  });

  it('锁2（行为）：失败 2 次后第三次不再出站；健康快照如实说"不可用 + 有跳过"', async () => {
    const mod = await import('../../src/engine/fengshui/yin/satellite_index');
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => { calls += 1; return new Response('boom', { status: 500 }); }));
    const bbox: [number, number, number, number] = [109.27, 34.37, 109.29, 34.39];
    expect(await mod.fetchSatelliteIndex(bbox, 'ndwi')).toBeNull();
    const afterFirst = calls;
    expect(afterFirst).toBeGreaterThan(0);
    expect(mod.getSatelliteSourceHealth().available).toBe(true);   // 一次失败还不冷却
    expect(await mod.fetchSatelliteIndex(bbox, 'ndwi')).toBeNull();
    const h = mod.getSatelliteSourceHealth();
    expect(h.available).toBe(false);                                // 连续两次 → 冷却
    expect(h.resumeInSec).toBeGreaterThan(0);
    // 第三次：不同 bbox（不命中缓存）且零出站
    const before = calls;
    expect(await mod.fetchSatelliteIndex([109.31, 34.41, 109.33, 34.43], 'ndvi')).toBeNull();
    expect(calls).toBe(before);
    expect(mod.getSatelliteSourceHealth().skipped).toBe(1);
  }, 60000);

  it('锁3：/api/health 暴露 satelliteIndex（不判失败；B4778 起优先 worker 自报）', () => {
    const srv = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    // B4778 迁移：改为能力断言 —— 该字段必须挂在 /api/health，且来源是「preferred」选择器
    // （原先钉死 `satelliteIndexHealth()`，而主线程那份恒初始值会把死源读成「正常」）。
    expect(srv).toMatch(/satelliteIndex: satelliteIndexHealth(Preferred)?\(\)/);
    const he = fs.readFileSync(path.join(process.cwd(), 'server', 'health_extra.ts'), 'utf8');
    expect(he).toContain('export function satelliteIndexHealth()');
    expect(he).toContain('export function satelliteIndexHealthPreferred()');
  });
});
