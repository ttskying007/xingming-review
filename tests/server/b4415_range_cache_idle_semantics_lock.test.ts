/**
 * B4415 —— `range_cache_idle` 在"全是冷读"时也报警
 *
 * 现场：巡检报 `rangeCache lookups=22 但 hits=0（缓存可能没生效）`；
 * 但紧接着两次 `/api/dem/copernicus` 请求后 health 是 **`lookups 31 / hits 12 / entries 13`** —— 缓存是好的。
 *
 * 判据：只有"缓存里**确实有条目**却 0 命中"才 WARN；条目为 0（全冷读）⇒ NA（样本不足）。
 *  ① 源码：WARN 分支被 `rangeCacheEntries > 0` 守住；
 *  ② **反证**：有条目仍 0 命中 ⇒ 仍必须能报出来（不许把闸门关掉）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B4415 rangeCache 0 命中语义', () => {
  it('① WARN 分支要求 entries > 0；cold-read 情形降为 NA', () => {
    const i = SRC.indexOf("add('warn', 'range_cache_idle'");
    expect(i).toBeGreaterThan(0);
    const before = SRC.slice(Math.max(0, i - 400), i);
    expect(before).toContain('(dem.rangeCacheEntries || 0) > 0');
    expect(SRC).toContain("add('na', 'range_cache_idle'");
    expect(SRC).toContain('全部是冷读');
  });

  it('② 反证：判定条件本身没被删（lookups≥20 且 hits===0 仍进入分支）', () => {
    expect(SRC).toContain('dem.rangeCacheLookups >= 20');
    expect(SRC).toContain("(dem.rangeCacheHits || 0) === 0");
  });
});
