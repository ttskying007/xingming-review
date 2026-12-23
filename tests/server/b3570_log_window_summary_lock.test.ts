import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * B3570 — 日志窗报告必须**三类分流**：探针 / 扫描器 / 真实用户
 *
 * 由来：以前每次日志驱动迭代都要现写脚本，口径还不一致。第一次抽象成脚本时把"非探针"都算真实用户，
 * 结果 10-22 的 `POST /api/session/reset_password` 401×10、`GET /api/session/properties` 401×9 被当成用户行为——
 * 查 UA 才发现是 `metabase-cve-2026-72898-detect/1.0` 互联网扫描器（**我们根本没有这些路由**）。
 * 不分出来，"真实用户错误率"会被彻底污染。
 *
 * 本锁用**人造日志**固定三类判定 + 5xx 时间聚集 + 最慢请求：
 *  - 探针：`ip=127.0.0.1` 或 `ua=node`
 *  - 扫描器：UA 命中 detect/scan/nmap/curl… 或路径命中 `/api/session/`、`/.env` 等
 *  - 其余：真实用户
 */
const run = (args: string[], dir: string) => {
  const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', ...args, '--json'], {
    encoding: 'utf8', env: { ...process.env, ACTIVITY_LOG_DIR: dir },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
};

describe('B3570 日志窗三类分流', () => {
  it('锁1：探针/扫描器/真实 三分，且扫描器不污染真实错误率', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3570-'));
    const rows = [
      { ts: 1, type: 'request', ip: '127.0.0.1', ua: 'node', path: 'GET /api/analyze', status: 500, durationMs: 10 },
      { ts: 2, type: 'request', ip: '9.9.9.9', ua: 'metabase-cve-2026-72898-detect/1.0', path: 'GET /api/session/properties', status: 401, durationMs: 2 },
      { ts: 3, type: 'request', ip: '8.8.8.8', ua: 'curl/8.18.0', path: 'GET /.env', status: 404, durationMs: 1 },
      { ts: 1000, type: 'request', ip: '1.1.1.1', ua: 'Mozilla/5.0 (iPhone)', path: 'GET /api/history', status: 200, durationMs: 120 },
      { ts: 2000, type: 'request', ip: '1.1.1.1', ua: 'Mozilla/5.0 (iPhone)', path: 'GET /api/dem/copernicus', status: 502, durationMs: 9000 },
    ];
    writeFileSync(join(dir, 'user_activity-20260101.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
    try {
      const d = run(['20260101', '20260101'], dir);
      const day = d.days[0];
      expect(day.probeRequests).toBe(1);
      expect(day.scannerRequests).toBe(2);
      expect(day.realRequests).toBe(2);
      // 真实用户的错误里**只有** 502，不该出现扫描器的 401/404
      expect(day.errorTop.map(([k]: [string, number]) => k)).toEqual(['502 GET /api/dem/copernicus']);
      expect(day.status['401']).toBeUndefined();
      expect(day.realIps).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('锁2：5xx 按"间隔 >5 分钟"切簇（B3564 的取证口径）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3570b-'));
    const mk = (ts: number) => JSON.stringify({ ts, type: 'request', ip: '1.1.1.1', ua: 'Mozilla/5.0', path: 'POST /api/dem/elevation', status: 502, durationMs: 1000 });
    const rows = [mk(0), mk(60_000), mk(120_000), mk(24 * 3600_000), mk(24 * 3600_000 + 60_000)];
    writeFileSync(join(dir, 'user_activity-20260102.jsonl'), rows.join('\n') + '\n', 'utf8');
    try {
      const d = run(['20260102', '20260102'], dir);
      const clusters = d.days[0].fiveClusters;
      expect(clusters.length).toBe(2);
      expect(clusters[0].n).toBe(3);
      expect(clusters[1].n).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('锁3：坏行/空行跳过，缺失日期不炸', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3570c-'));
    writeFileSync(join(dir, 'user_activity-20260103.jsonl'), 'not json\n\n{"ts":1,"type":"stay","sessionId":"s"}\n', 'utf8');
    try {
      const d = run(['20260103', '20260105'], dir);
      expect(d.days.length).toBe(1);           // 01-04 / 01-05 缺失 → 跳过
      expect(d.days[0].total).toBe(1);
      expect(d.days[0].requests).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});

/**
 * B3571 补：`server_errors-YYYY-MM-DD.jsonl`（B3498 起 console.error 落盘）也要汇总。
 * 与 user_activity 互补——前者"服务端自己喊疼"（含栈），后者"请求事实"。
 * 进程级事件（uncaughtException / unhandledRejection）必须单独标出。
 */
describe('B3571 服务端错误日志汇总', () => {
  it('锁1：按首行分组 + 首末时间 + 标出 uncaughtException', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3571-'));
    const rows = [
      { ts: 1000, text: 'Chat API Error:\nTypeError: boom\n  at x', extra: 'TypeError: boom' },
      { ts: 2000, text: 'Chat API Error:\nTypeError: boom2', extra: 'TypeError: boom2' },
      { ts: 3000, text: '[uncaughtException]', extra: 'Error: listen EADDRINUSE: address already in use 0.0.0.0:3108' },
      { ts: 4000, text: '[unhandledRejection]', extra: 'Error: nope' },
    ];
    writeFileSync(join(dir, 'server_errors-2026-01-06.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
    try {
      const d = run(['20260106', '20260106'], dir);
      const se = d.days[0].serverErrors;
      expect(se.total).toBe(4);
      expect(se.groups[0].message).toBe('Chat API Error:');
      expect(se.groups[0].count).toBe(2);
      expect(se.fatal.map((f: { kind: string }) => f.kind).sort()).toEqual(['uncaughtException', 'unhandledRejection']);
      expect(se.fatal[0].detail).toContain('EADDRINUSE');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('锁2：没有 server_errors 文件 → serverErrors=null（不误报 0 条）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3571b-'));
    writeFileSync(join(dir, 'user_activity-20260107.jsonl'), JSON.stringify({ ts: 1, type: 'request', ip: '1.1.1.1', ua: 'Mozilla/5.0', path: 'GET /api/health', status: 200, durationMs: 5 }) + '\n', 'utf8');
    try {
      const d = run(['20260107', '20260107'], dir);
      expect(d.days[0].serverErrors).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
