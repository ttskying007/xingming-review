/**
 * B4414 —— 巡检把"22 次输入各不同"判成"缓存键不稳定"
 *
 * 现场（patrol）：
 * ```
 * ⚠ [cache_key_unstable] 缓存 fengshui 有过重复请求却从未命中（hits 0/22，条目 15，淘汰 0，跳过写入 1）
 * ```
 * 但实测**同一 body 连发两次**：`13,725ms → 368ms` —— 明显是**命中**，键是稳的。
 *
 * 根因：旧判据用 `size + skipped < misses` **推断**"有过重复请求"。可这个不等式在
 * ①字节上限淘汰 ②降级跳过写入 ③按策略不写 时都成立，**并不蕴含重复键**。
 *
 * 处置：缓存 `stats()` 增加**直接测量** `sets` / `overwrites`（set 时 key 已存在）：
 *   · `overwrites > 0 && hits === 0` ⇒ 真有同键重复却没命中 ⇒ WARN；
 *   · `overwrites === 0` ⇒ 输入各自不同 ⇒ NA（样本不足，不下结论）；
 *   · 旧构建无 `overwrites` ⇒ 也 NA（"字段缺失"不是"键不稳定"）。
 *
 * 判据：①计数器行为；②分类器三态；③巡检 `cache_no_hit` 同判据；④旧构建降级为 NA。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createTtlCache } from '../../server/engine_cache.ts';
import { classifyCacheHits } from '../../scripts/lib/ephemeris_cache_rules.mjs';

describe('B4414 缓存 0 命中的三态语义', () => {
  it('① createTtlCache：sets/overwrites 如实计数（同 key 写两次 = 1 次 overwrite）', () => {
    const c = createTtlCache<number>(10, 60_000);
    c.set('a', 1);
    c.set('b', 2);
    c.set('a', 3);            // 同 key 再写 ⇒ overwrites 1
    const st = c.stats();
    expect(st.sets).toBe(3);
    expect(st.overwrites).toBe(1);
    expect(st.size).toBe(2);
  });

  it('② 分类器：overwrites>0 且 0 命中 ⇒ WARN；overwrites=0 ⇒ NA', () => {
    const warn = classifyCacheHits({ hits: 0, requests: 22, size: 15, evicted: 0, overwrites: 3, skippedWrites: { degraded: 1 } }, 'fengshui');
    expect(warn.level).toBe('warn');
    expect(warn.code).toBe('cache_key_unstable');

    const na = classifyCacheHits({ hits: 0, requests: 22, size: 15, evicted: 0, overwrites: 0, skippedWrites: { degraded: 1 } }, 'fengshui');
    expect(na.level).toBe('na');
    expect(na.code).toBe('cache_no_repeat');
  });

  it('③ 反证：真的"同键写了多次却 0 命中"必须仍能报出来（不许把闸门关掉）', async () => {
    const c = createTtlCache<number>(10, 60_000);
    c.get('k');               // 1 次未命中
    c.set('k', 1);
    c.get('k2');              // 另一次未命中（不同 key）
    c.set('k2', 2);
    c.set('k2', 3);           // 同键重复写 ⇒ overwrites 1
    const st = c.stats();
    const v = classifyCacheHits(st, 'demo');
    expect(st.overwrites).toBeGreaterThan(0);
    expect(v.code).toBe('cache_key_unstable');
  });

  it('④ 旧构建（无 overwrites 字段）⇒ NA，不许读成"键不稳定"', () => {
    const v = classifyCacheHits({ hits: 0, requests: 30, size: 10, evicted: 0 }, 'old-build');
    expect(v.level).toBe('na');
  });

  it('⑤ 巡检 cache_no_hit 也按 overwrites 判（源码级，防止又回到 requests>=20 就 warn）', () => {
    const src = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    const i = src.indexOf("add('warn', 'cache_no_hit'");
    expect(i).toBeGreaterThan(0);
    const seg = src.slice(Math.max(0, i - 600), i);
    expect(seg).toContain('ow > 0');
  });
});
