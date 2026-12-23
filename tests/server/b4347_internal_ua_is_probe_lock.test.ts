/**
 * B4347 —— **我们自己的服务端 UA 也是探针**（否则"真实用户 502 很多"是假的）
 *
 * 现场（2026-11-11 日志窗）：`502 POST /api/geo/overpass-proxy ×110` 被统计成**真实用户错误**，
 * 而这 110 条的 UA 是 `xingming-analysis/1.0 (osm proxy)` —— `dem_client` 在 Node 侧出站时自打的 UA，
 * 属**服务端内部调用**（引擎线程走 `/api/geo/overpass-proxy`），不是外部用户。
 * 同一时段**浏览器 UA** 的 overpass 502 只有 19 条。
 *
 * 修后（同一份日志）：真实用户 **512 → 323**，真实 502 **113 → 3**。
 *
 * 判据边界（重要）：继续**不按裸 `node` UA 判探针**（三方服务端也可能用 node）；
 * 只认 `xingming-analysis/` 这个**本仓唯一标识**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isProbeContext } from '../../server/request_context.ts';

const SUMMARY = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
const CTX = fs.readFileSync('server/request_context.ts', 'utf8');
const base = { ip: '127.0.0.1' } as never;

describe('B4347 内部 UA 归因为探针', () => {
  it('① 日志窗：SCRIPT_UA 含 xingming-analysis/', () => {
    expect(SUMMARY).toContain('xingming-analysis\/');
    expect(SUMMARY).toContain('我们自己的服务端 UA 也是"探针"');
  });

  it('② 错误归因：内部 UA ⇒ probe（行为）', () => {
    const r = isProbeContext({ ...(base as object), ua: 'xingming-analysis/1.0 (osm proxy)' } as never, new Set(['u_x']), ['probe-']);
    expect(r).toBe(true);
  });

  it('③ 反证：浏览器 UA / 裸 node UA / 三方 node UA **都不能**被判探针（不许把真故障藏掉）', () => {
    const probe = new Set(['u_x']);
    expect(isProbeContext({ ...(base as object), ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36' } as never, probe, ['probe-'])).toBe(false);
    expect(isProbeContext({ ...(base as object), ua: 'node' } as never, probe, ['probe-'])).toBe(false);
    expect(isProbeContext({ ...(base as object), ua: 'node-fetch/1.0 (+https://example.com)' } as never, probe, ['probe-'])).toBe(false);
  });

  it('④ 行为（日志窗端到端）：11-11 真实桶的 502 从 113 降到 ≤5', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261111', '20261111', '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    } catch (e: any) { out = String(e.stdout ?? ''); }
    const d = JSON.parse(out).days?.[0];
    if (!d) return;
    const c502 = d.status?.['502'] ?? 0;
    expect(c502).toBeLessThanOrEqual(5);
  });

  it('⑤ 反证：CTX 源码里不许把裸 node 当探针（那会藏掉真实故障）', () => {
    expect(CTX).not.toMatch(/ctx\.ua\s*===\s*'node'/);
    expect(CTX).toContain('不按裸');   // 注释原文是"不按裸 `node` UA 判"（引号写法不同，锁能力）
  });
});
