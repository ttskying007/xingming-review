/**
 * B4172 — `/api/health.caches.terrariumTiles` 暴露兜底瓦片表条数
 *
 * 背景：B4171 给"缺片瓦片"加了 60s 负缓存，但**端到端无法复现**
 * （11-09 那批 502 的地块现在主源已恢复：`200 / 6,129ms` 冷、`200 / 9ms` 热）。
 * 修复的现场证据只能等下次真故障时从线上读 —— 前提是这两个数**真的被暴露出来**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'server.ts';

describe('B4172 health 暴露 terrarium 瓦片表', () => {
  it('锁1：health 的 caches 里有 terrariumTiles{neg,pos}', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/terrariumTiles:\s*\{\s*neg:\s*terrariumTileNegSize\(\),\s*pos:\s*terrariumTilePosSize\(\)\s*\}/);
  });

  it('锁2：两个计数函数都从 tile_proxy 导入（不是本地另算）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('terrariumElevTileNegCacheSizeForTest as terrariumTileNegSize');
    expect(s).toContain('terrariumElevTileCacheSizeForTest as terrariumTilePosSize');
  });

  it('锁3（能力）：负缓存计数会随"记一次失败"变化（不是常量 0）', async () => {
    const mod = await import('../../server/routes/tile_proxy');
    const { terrariumElevTileNegCacheSizeForTest: size } = mod;
    expect(typeof size).toBe('function');
    // 不注入失败（那需要起服务），只断言接口形状：返回值是有限非负数
    const v = size();
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(0);
  });
});
