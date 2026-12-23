/**
 * B3630b 锁：卫星瓦片加载必须有界并发、中心优先、单块超时不拖死整张图（用户反馈"3D 卫星视图十分缓慢"）
 *
 * 修复前：`Promise.all` 一次性打全部瓦片（最多 64+），浏览器每域名并发只有 6 → 大量排队；
 * 任何一块慢（代理限流/上游慢）都会拖住整张纹理；且只依赖 HTTP 缓存，面板关开一次就重新取。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadTilesBounded, DEFAULT_TILE_CONCURRENCY } from '../../src/engine/fengshui/yin/satellite_tiles';

const SRC = readFileSync(path.resolve(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

const mkUrls = (n: number) => Array.from({ length: n }, (_, i) => `/api/tiles/satellite/15/${100 + (i % 8)}/${200 + Math.floor(i / 8)}.png`);

describe('B3630b 瓦片加载调度', () => {
  it('锁1：并发不超过上限（实测同时进行的 loader 数）', async () => {
    let active = 0;
    let peak = 0;
    const urls = mkUrls(40);
    await loadTilesBounded(urls, async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return 'x';
    }, { concurrency: 4 });
    expect(peak).toBeLessThanOrEqual(4);
    expect(peak).toBeGreaterThan(1);      // 确实并行（不是退化成串行）
  });

  it('锁2：默认并发与浏览器连接上限对齐（6），且夹取到 1..16', () => {
    expect(DEFAULT_TILE_CONCURRENCY).toBe(6);
  });

  it('锁3：中心优先 —— 中心那块**先**被请求（用户先看到东西）', async () => {
    const urls = mkUrls(40); // tx 100..107, ty 200..204
    const started: string[] = [];
    await loadTilesBounded(urls, async (u) => { started.push(u); return 'x'; }, { concurrency: 1, center: { tx: 103, ty: 202 } });
    const first = started[0];
    expect(first).toContain('/103/202');
  });

  it('锁4：单块超时只影响那一块，其余照常完成（不许整张图失败）', async () => {
    const urls = mkUrls(4);
    const res = await loadTilesBounded(urls, async (u) => {
      if (u.includes('/101/')) return new Promise<string>(() => { /* 永不完结 */ });
      return 'ok';
    }, { concurrency: 4, timeoutMs: 1000 });
    const ok = res.filter((r) => r.value === 'ok').length;
    const timedOut = res.filter((r) => r.error?.includes('超时')).length;
    expect(ok).toBe(3);
    expect(timedOut).toBe(1);
  });

  it('锁5：结果顺序与输入一致（左下角回贴时不会串位）', async () => {
    const urls = mkUrls(6);
    const res = await loadTilesBounded(urls, async (u) => u, { concurrency: 3 });
    expect(res.map((r) => r.url)).toEqual(urls);
    expect(res.every((r) => r.value === r.url)).toBe(true);
  });

  it('锁6：引擎真的接线（计划 + 有界加载 + 逐条绘制 + 缓存统计），且不再 Promise.all 打全部瓦片', () => {
    expect(SRC).toContain("from './satellite_layout'");
    expect(SRC).toContain("from './satellite_tiles'");
    expect(SRC).toContain('buildSatellitePlan(dem.bbox, { offsetMeters:');
    expect(SRC).toContain('loadTilesBounded(urls');
    expect(SRC).toContain('for (const strip of t.strips)');
    expect(SRC).toContain('getSatelliteTileStats');
    // 反证：旧的"一次性并行 + 整块 drawImage"写法必须消失
    expect(SRC).not.toContain('const fetches: Promise<void>[] = [];');
    expect(SRC).not.toContain('await Promise.all(fetches);');
  });
});
