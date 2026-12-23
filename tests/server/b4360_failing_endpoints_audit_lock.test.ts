/**
 * B4360 —— "失败且很慢"的端点普查（把 B4349/B4358/B4359 的发现过程固化成命令）
 *
 * 这三个 bug 都不是从代码里看出来的，而是把"失败端点 × 日期 × p50 耗时"排成表才显形：
 * ```
 * POST /api/dem/elevation      11th 263×(p50 12,014ms) ｜ 13th 35×(6ms)      ← 修好后 p50 掉两个数量级
 * POST /api/geo/overpass-proxy 11th 132×(10,010ms) ｜ 13th 13×(15,012ms)     ← 没修，一直等满超时
 * GET  /api/dem/ndwi           11th 484×(2,034ms)                            ← 每次失败等 2s
 * ```
 * 判据：失败（>=400）且 p50 ≥ `--min-ms`（默认 1000）且 n ≥ `--min-n`（默认 3）⇒ 值得加冷却/快失败。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  findSlowFailingEndpoints,
  readRecentRequestRows,
  endpointKey,
} from '../../scripts/audit_failing_endpoints.mjs';

const SCRIPT = 'scripts/audit_failing_endpoints.mjs';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0';
const probeRow = (o: Record<string, unknown>) => ({ type: 'request', ua: BROWSER, ...o });

const runCli = (args: string[], env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4360 失败端点普查', () => {
  it('① 纯函数：12s 失败 ×5 ⇒ 命中；200ms 失败 ×5 ⇒ 不命中；2xx 不算', () => {
    const slow = Array.from({ length: 5 }, () => probeRow({ path: 'POST /api/dem/elevation', status: 502, durationMs: 12000 }));
    const fastFail = Array.from({ length: 5 }, () => probeRow({ path: 'POST /api/x', status: 400, durationMs: 200 }));
    const ok = Array.from({ length: 5 }, () => probeRow({ path: 'POST /api/y', status: 200, durationMs: 20000 }));
    const found = findSlowFailingEndpoints([...slow, ...fastFail, ...ok]);
    expect(found.map((f) => f.endpoint)).toEqual(['POST /api/dem/elevation']);
    expect(found[0].n).toBe(5);
    expect(found[0].p50).toBe(12000);
  });

  it('② 次数下限：失败但 n < minN ⇒ 不命中（避免偶发一条拉红）', () => {
    const rows = Array.from({ length: 2 }, () => probeRow({ path: 'POST /api/z', status: 500, durationMs: 9000 }));
    expect(findSlowFailingEndpoints(rows)).toEqual([]);
    expect(findSlowFailingEndpoints(rows, { minN: 2 }).length).toBe(1);
  });

  it('③ 探针默认排除（自己的探针失败 ≠ 用户受影响），--include-probe 才计入', () => {
    const probe = Array.from({ length: 4 }, () => ({ type: 'request', ua: 'node', path: 'POST /api/z', status: 502, durationMs: 9000 }));
    expect(findSlowFailingEndpoints(probe)).toEqual([]);
    expect(findSlowFailingEndpoints(probe, { includeProbe: true }).length).toBe(1);
  });

  it('④ CLI 端到端：fixture 目录能读出并报告（含 endpoint 归并 query）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4360-'));
    try {
      const rows = Array.from({ length: 4 }, (_, i) => probeRow({
        path: 'GET /api/dem/ndwi?bbox=1,2,3,4&i=' + i, status: 502, durationMs: 2100,
      }));
      fs.writeFileSync(path.join(dir, 'user_activity-20260101.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
      const r = runCli(['--days', '1', '--json'], { ACTIVITY_LOG_DIR: dir });
      expect(r.code).toBe(0);
      const j = JSON.parse(r.out);
      expect(j.found.length).toBe(1);
      expect(j.found[0].endpoint).toBe('GET /api/dem/ndwi');   // query 被归并
      expect(j.found[0].n).toBe(4);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('⑤ 反证：未知参数 ⇒ exit 2（不许静默忽略，B3947）', () => {
    const r = runCli(['--days', '1', '--minm', '500']);
    expect(r.code).toBe(2);
    expect(r.out).toContain('未知参数');
  });

  it('⑥ 被 import 时不跑 CLI（`isMain` 守卫）；`endpointKey` 归并方法+路径', () => {
    expect(endpointKey('GET /api/a?x=1')).toBe('GET /api/a');
    expect(endpointKey('POST /api/b')).toBe('POST /api/b');
    // import 本身不打印报告（本文件顶部 import 已经证明），且 readRecentRequestRows 可单独调用
    const rr = readRecentRequestRows('server/data', 1);
    expect(Array.isArray(rr.rows)).toBe(true);
  });
});
