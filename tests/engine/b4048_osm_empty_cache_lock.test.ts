/**
 * B4048 — **全空 OSM 结果不许长缓存**（否则一次截断 ⇒ 永久 0）
 *
 * 实测（2026-11-08，北京西站 1km）：直接查 Overpass 得 `railway 89 / bridge 39`，
 * 而引擎侧**始终 0** —— 某次查询被截断（9 个子查询含 `building[height]`）后把空结果写进
 * **24h 缓存**，之后所有调用都命中这份空结果。12 个抽查地块因此 `osmRailways` 全空（B4047 的"待查"）。
 *
 * 口径（B3777 同族）：**"没取到"不许被缓存成"源里没有"**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4048 OSM 空结果缓存策略', () => {
  it('锁1：全空结果不写入缓存', () => {
    expect(SRC).toContain('const allEmpty = bridges.length === 0 && towers.length === 0 && railways.length === 0 && buildings.length === 0;');
    // B4237 迁移（**锁能力不锁字面量**）：写入条件多了"降级结果（buildingsSkipped）也不缓存"。
    // 判据不变：**全空必须不写缓存**。
    expect(SRC).toContain('if (!allEmpty && !buildingsSkipped) setOsmCache(ck, result);');
  });

  it('锁2（不误伤）：部分为空仍缓存（真实分布）', () => {
    // 例如只有 towers 的城区 —— 必须照常缓存，否则每次重查白烧 3-8s
    // B4237 迁移（**锁能力不锁字面量**）：写入条件多了"降级结果（buildingsSkipped）也不缓存"。
    // 判据不变：**全空必须不写缓存**。
    expect(SRC).toContain('if (!allEmpty && !buildingsSkipped) setOsmCache(ck, result);');
    // 反证：不许写成"任一为空就不缓存"
    expect(SRC).not.toContain('if (bridges.length > 0) setOsmCache(ck, result)');
  });

  it('锁3：留痕（说明为什么只在全空时不缓存）', () => {
    expect(SRC).toContain('B4048');
    expect(SRC).toContain('永久 0');
    expect(SRC).toContain('89 条铁路被缓存成 0');
  });
});
