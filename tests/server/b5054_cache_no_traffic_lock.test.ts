import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { classifyCacheHits } from '../../scripts/lib/ephemeris_cache_rules.mjs';

/**
 * B5054 —— **`requests === 0` 不是"命中率 0%"，是"还没有请求"**
 *
 * 现场（每次重启后）：巡检打 `✓ [cache_hits] 缓存 engine：hits/req 0/0（0%），条目 0` ——
 * 读者会读成"缓存没起作用"，实际是**本进程还没处理过任何请求**。
 * 与 B5053（AI 未调用判 na）、B4983（`reported:false` 判 na）同一条：**未测不许报绿/报警**。
 */

describe('B5054 缓存"无请求"判 na', () => {
  it('① 0 请求 ⇒ na cache_no_traffic（不是 ok cache_hits）', () => {
    const r = classifyCacheHits({ requests: 0, hits: 0, size: 0, evicted: 0, overwrites: 0 }, 'engine');
    expect(r.level).toBe('na');
    expect(r.code).toBe('cache_no_traffic');
    expect(r.detail).toContain('还没有请求');
  }, 'engine');

  it('② 反证：有请求且命中过 ⇒ 仍 ok（不许一律降 na）', () => {
    const r = classifyCacheHits({ requests: 10, hits: 6, size: 4, evicted: 0, overwrites: 2 }, 'engine');
    expect(r.level).toBe('ok');
    expect(r.code).toBe('cache_hits');
  }, 'engine');

  it('③ 反证：同键重复却没命中 ⇒ 仍 warn（三态未被顶掉）', () => {
    const r = classifyCacheHits({ requests: 5, hits: 0, size: 5, evicted: 0, overwrites: 3 }, 'engine');
    expect(r.level).toBe('warn');
    expect(r.code).toBe('cache_key_unstable');
  }, 'engine');

  it('④ 反证：旧构建无 size 字段 ⇒ 仍 na cache_size_unknown（不是 no_traffic）', () => {
    const r = classifyCacheHits({ requests: 5, hits: 0, evicted: 0, overwrites: 0 }, 'engine');
    expect(r.code).toBe('cache_size_unknown');
  }, 'engine');

  it('⑤ 源码顺序：requests===0 的判定在 size 判定之前（否则 0 请求 + 无 size 会串档）', () => {
    const s = fs.readFileSync('scripts/lib/ephemeris_cache_rules.mjs', 'utf8');
    const a = s.indexOf('if (requests === 0)');
    const b = s.indexOf("if (typeof st?.size !== 'number')");
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
  }, 'engine');
}, 'engine');
