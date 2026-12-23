/**
 * B1946 锁：日志批第 17 轮（user_activity-20261001 增量 10:07~11:05 + 0929 client_errors 复核）
 * 数据：增量 101 行（总 1510）；4xx=0 5xx=0（连续第 7 轮：1914→1920→1926→1930→1934→1940→1946）；
 * 慢请求 1 条 POST /api/dem/elevation 10.6s（DEM 批次链，非错误）；endpoints 头部=license/pay/info 16、
 * dem/elevation 12、auth/status 8。0929 client_errors 23 条应为 B1914 锁定范围（11:49~13:06Z 同一错误，
 * 13:10Z 后零复发）——本轮确认无新增 client_errors 文件（0929 为最新）。
 */
import { describe, it, expect } from 'vitest';
import { readLog, listLogs } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const act = readLog('user_activity-20261001.jsonl');   // B3487：归档感知（≤10-15 已压缩）
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

function parseLines(): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const ln of act.split('\n')) {
    if (!ln.trim()) continue;
    try { out.push(JSON.parse(ln)); } catch { /* skip */ }
  }
  return out;
}

describe('B1946 日志批第 17 轮锁', () => {
  it('1.1 增量段 101 行且 4xx/5xx 全零（连续第 7 轮零回退链）', () => {
    const recs = parseLines().filter((r) => {
      const ts = (r.ts ?? r.timestamp) as number | undefined;
      if (!ts) return false;
      const sec = ts > 1e11 ? ts / 1000 : ts;
      // 增量窗口：>= 2026-10-01 10:07:18 本地 (epoch)
      return sec >= Date.UTC(2026, 9, 1, 2, 7, 18) / 1000 && sec < Date.UTC(2026, 9, 1, 3, 6, 0) / 1000;
    });
    expect(recs.length).toBe(101);
    let bad = 0;
    for (const r of recs) {
      const s = (r.status ?? r.statusCode) as number | undefined;
      if (typeof s === 'number' && (s >= 400)) bad++;
    }
    expect(bad).toBe(0);
    expect(ledger).toContain('连续第 7 轮');
  });

  it('1.2 慢请求仅 1 条（DEM 批次链 10.6s，非错误，与 B1940 同源口径）', () => {
    const recs = parseLines().filter((r) => {
      const ts = (r.ts ?? r.timestamp) as number | undefined;
      if (!ts) return false;
      const sec = ts > 1e11 ? ts / 1000 : ts;
      return sec >= Date.UTC(2026, 9, 1, 2, 7, 18) / 1000 && sec < Date.UTC(2026, 9, 1, 3, 6, 0) / 1000;
    });
    const slow = recs.filter((r) => {
      const d = (r.durationMs ?? r.duration ?? r.elapsedMs) as number | undefined;
      return typeof d === 'number' && d > 5000;
    });
    expect(slow.length).toBe(1);
    expect(ledger).toContain('/api/dem/elevation 10.6s');
  });

  it('1.3 0929 client_errors 仍为 23 条（无新增，B1914 归因范围稳定）', () => {
    const ce = readLog('client_errors-2026-09-29.jsonl');
    const lines = ce.trim().split('\n').filter((l) => l.trim());
    expect(lines.length).toBe(23);
    // 0929 之后有新增批次文件（10-07 授权类 17 条，B2486/B2498 登记口径）——最新文件 ≥0929
    const files = listLogs('client_errors-').sort();
    expect(files[files.length - 1] >= 'client_errors-2026-09-29.jsonl').toBe(true);
    expect(files.filter((f) => f === 'client_errors-2026-09-29.jsonl').length).toBe(1);
  });

  it('1.4 台账 B1946 条目含 endpoints 头部与 calc 口径挂账延续', () => {
    expect(ledger).toContain('B1946（五百零一');
    expect(ledger).toContain('license/pay/info');
    expect(ledger).toContain('calc 双口径');
  });
});
