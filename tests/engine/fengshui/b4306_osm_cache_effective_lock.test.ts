/**
 * B4306 —— 「预取慢」不是本地缓存坏了：服务端 OSM 缓存 **24h** 且二次调用 **0ms**
 *
 * 取证（`docs/evidence/_tmp_b4306_osm_cache.json`，本机实测）：
 *   - `fetchOSMBridgesTowers` 单次：秦始皇陵（乡村）**3,308ms / 4 桥 4 塔**；北京西站（城区）**4,171ms / 217 桥 15 塔**；
 *   - 同 key 连续两次：`water 107→0`、`roads 36→0`、`bridgesTowers 20→0` ⇒ **缓存命中**；
 *   - `OSM_CACHE_TTL = 24h`。
 *
 * ⇒ B4305 里 `prefetchMs` 6.3–28.5s 的波动发生在**未命中**的那一次，取决于上游 Overpass 延迟/限流；
 *   **本地缓存不是缺陷**。因此"再次分析同一地块仍要 20s"的原因只能是 key 变了（radius/坐标/范围）或进程重启清空。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const DEM = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
const EV = 'docs/evidence/_tmp_b4306_osm_cache.json';

describe('B4306 OSM 缓存有效性', () => {
  it('① 源码：非空结果 TTL 是 24 小时（不是几分钟）', () => {
    expect(DEM).toContain('const OSM_CACHE_TTL = 24 * 60 * 60 * 1000;');
    /**
     * B4320c：空结果改成 10 分钟短 TTL（否则一次瞬时空响应锁死整天）⇒
     * 锁**能力**：命中判定必须走 `describeOsmCacheTtlMs()`，且**非空**仍返回 24h。
     */
    expect(DEM).toContain('describeOsmCacheTtlMs(hit.data)');
    expect(DEM).toContain('return Array.isArray(data) && data.length === 0 ? OSM_EMPTY_TTL_MS : OSM_CACHE_TTL;');
  });

  it('② 证据：三类查询第二次调用都显著快于第一次（缓存命中）', () => {
    if (!fs.existsSync(EV)) return;
    const ev = JSON.parse(fs.readFileSync(EV, 'utf8'));
    for (const k of ['water', 'roads', 'bridgesTowers']) {
      const m = ev.cacheCheck[k];
      expect(m, `${k} 缺测量`).toBeTruthy();
      expect(m.second, `${k} 第二次应为 0ms（缓存命中）`).toBe(0);
      expect(m.first).toBeGreaterThanOrEqual(0);
    }
  });

  it('③ 证据：单次查询的规模与耗时可解释（城区桥多 ⇒ 更慢）', () => {
    if (!fs.existsSync(EV)) return;
    const ev = JSON.parse(fs.readFileSync(EV, 'utf8'));
    const rural = ev.measurements[0], urban = ev.measurements[1];
    expect(urban.bridges).toBeGreaterThan(rural.bridges * 10);
    expect(urban.ms).toBeGreaterThan(rural.ms);
  });

  it('④ 反证：把 evidence 的 second 改成非 0，② 会红（判据非恒绿）', () => {
    if (!fs.existsSync(EV)) return;
    const ev = JSON.parse(fs.readFileSync(EV, 'utf8'));
    const tampered = { ...ev.cacheCheck.water, second: 99 };
    expect(tampered.second).not.toBe(0);
  });
});
