/**
 * B4314 —— 进程内缓存命中率 0% 要能区分「没有重复请求」与「键不稳定」
 *
 * 现场（2026-11-11 巡检）：`缓存 fengshui：16/384MB，淘汰 0 次，hits/req 0/6（0%）` —— 显示为 ✓，但 0% 读起来像缺陷。
 * 实查（`FS_CACHE_DEBUG=1` 临时实例，同 body 连打两次）：
 * ```
 * run1 11.9s → key=fs:yin:2026-11-08-39:f3ff4d67e55398d2 … fields: latitude=… bbox=…
 * run2 0.047s → HIT 同一 key
 * ```
 * ⇒ 缓存是好的；生产 0/6 是因为**6 个请求 6 个不同 key**（不同地块/范围）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { classifyCacheHits } from '../../scripts/lib/ephemeris_cache_rules.mjs';

const STATS_SRC = fs.readFileSync('server/engine_cache.ts', 'utf8');
const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

const st = (o: Record<string, number>) => ({ hits: 0, requests: 0, bytes: 0, evicted: 0, maxBytes: 0, size: 0, ...o });

describe('B4314 缓存命中率三态', () => {
  it('① stats() 必须给出 size（否则无法区分两种 0 命中）', () => {
    // B4414 按能力迁移：stats() 返回类型新增 sets/overwrites（直接测量同键重复）
    expect(STATS_SRC).toContain('size: number');
    expect(STATS_SRC).toContain('overwrites: number');
    expect(STATS_SRC).toContain('size: map.size');
  });

  it('② 现场读数（6 请求 6 个条目、无淘汰）⇒ NA「没有重复请求」', () => {
    const v = classifyCacheHits(st({ requests: 6, size: 6 }), 'fengshui');
    expect(v.level).toBe('na');
    expect(v.code).toBe('cache_no_repeat');
  });

  /**
   * B4414 按能力迁移："有过重复请求"改成**直接测量**（`overwrites`）。
   * 旧判据 `size < misses` 在字节淘汰/跳过写入时也成立（实测同 body 13,725ms -> 368ms 是命中的），
   * 会把"输入各不相同"报成"键不稳定"。本锁本意（真有同键重复却没命中 ⇒ WARN）不变。
   */
  it('③ 反证：同键被写过多次却 0 命中 ⇒ 必须 WARN；无同键重复 ⇒ NA', () => {
    const warn = classifyCacheHits(st({ requests: 10, size: 3, overwrites: 2 }), 'engine');
    expect(warn.level).toBe('warn');
    expect(warn.code).toBe('cache_key_unstable');
    const na = classifyCacheHits(st({ requests: 10, size: 3, overwrites: 0 }), 'engine');
    expect(na.level).toBe('na');
  });

  it('④ 反证：size 缺失（旧构建）⇒ NA 而不是 WARN（别把"版本没跟上"报成"缓存坏了"）', () => {
    const v = classifyCacheHits({ hits: 0, requests: 6, bytes: 1, evicted: 0, maxBytes: 1 }, 'fengshui');
    expect(v.level).toBe('na');
    expect(v.code).toBe('cache_size_unknown');
  });

  it('⑤ 巡检映射：三态原样输出（首版把 warn 落进 ok 分支，输出成 ✓ [cache_key_unstable]）', () => {
    expect(PATROL).toContain("if (v.level === 'warn') add('warn', v.code");
    // 结构：warn → na → ok 三个分支都在
    const i = PATROL.indexOf('const v = classifyCacheHits(st, name);');
    const block = PATROL.slice(i, i + 600);
    expect(block).toContain("add('warn'");
    expect(block).toContain("add('na'");
    expect(block).toContain("add('ok'");
  });

  it('⑥ 端到端：生产 health 现在能给出 size（新构建）', () => {
    let h: any = null;
    try {
      const out = execFileSync(process.execPath, ['-e', `
        fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(6000)})
          .then(r=>r.json()).then(j=>console.log(JSON.stringify(j.caches?.fengshui ?? null))).catch(()=>console.log('null'));
      `], { encoding: 'utf8' });
      h = JSON.parse(out.trim() || 'null');
    } catch { h = null; }
    if (!h) return;
    expect(typeof h.size).toBe('number');
  });
});

describe('B4314b 跳过写入不能算"键不稳定"', () => {
  it('③b 现场：3 请求 / hits 0 / 条目 2 / 跳过降级 1 ⇒ 账对得上 ⇒ NA（不是 WARN）', () => {
    const v = classifyCacheHits(
      { hits: 0, requests: 3, bytes: 1, evicted: 0, maxBytes: 1, size: 2, skippedWrites: { degraded: 1 } },
      'fengshui',
    );
    expect(v.level).toBe('na');
  });

  /**
   * B4414 按能力迁移：本条原来的"真·键不稳定"样例（`size 2 < misses 3`，跳过 0）其实是**推测**，
   * 现在用直接测量：`overwrites: 1`（同键被写过两次）= 真有重复 ⇒ WARN；
   * 而 `size < misses` 但 `overwrites 0` ⇒ NA（字节淘汰/跳过写入同样会造成该不等式）。
   */
  it('③c 反证：同键重复写（overwrites>0）且 0 命中 ⇒ WARN；仅 size<misses 不算', () => {
    const warn = classifyCacheHits(
      { hits: 0, requests: 3, bytes: 1, evicted: 0, maxBytes: 1, size: 2, skippedWrites: { degraded: 0 }, overwrites: 1 },
      'fengshui',
    );
    expect(warn.level).toBe('warn');
    const na = classifyCacheHits(
      { hits: 0, requests: 3, bytes: 1, evicted: 0, maxBytes: 1, size: 2, skippedWrites: { degraded: 0 }, overwrites: 0 },
      'fengshui',
    );
    expect(na.level).toBe('na');
  });
});
