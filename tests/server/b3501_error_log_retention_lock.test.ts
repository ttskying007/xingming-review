import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * B3501 — 错误日志保留策略锁（补 B3498/B3499 的「不轮转」差距）
 *
 * 背景：`server_errors-YYYY-MM-DD.jsonl` 按天新增、只增不减；B3498 刚修掉「每请求写一行」的假日志，
 * 但真出问题时（某个 500 循环）仍会快速膨胀且无清理。→ 启动时按 `ERROR_LOG_KEEP_DAYS`（默认 30）清理。
 */
const mkdir = () => mkdtempSync(join(tmpdir(), 'b3501-'));

describe('B3501 错误日志保留策略', () => {
  it('锁1：超过保留期的 server_errors-*.jsonl 被删除，未超期的保留，其它文件不碰', async () => {
    const dir = mkdir();
    const old = join(dir, 'server_errors-2020-01-01.jsonl');
    const fresh = join(dir, 'server_errors-2099-12-31.jsonl');
    const other = join(dir, 'user_activity-20200101.jsonl');
    for (const f of [old, fresh, other]) writeFileSync(f, '{}\n');
    const oldMs = Date.now() - 400 * 24 * 3600 * 1000;
    utimesSync(old, new Date(oldMs), new Date(oldMs));
    process.env.ERROR_LOG_DIR = dir;
    delete process.env.ERROR_LOG_FILE;
    const mod = await import('../../server/error_log.ts');
    const res = mod.pruneServerErrorLogs(30);
    expect(res.deleted).toBe(1);
    expect(existsSync(old)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
    expect(existsSync(other)).toBe(true);   // 非目标文件名绝不删除
    delete process.env.ERROR_LOG_DIR;
  });

  it('锁2：设置了 ERROR_LOG_FILE 时完全不清理（保护自定义/测试路径）', async () => {
    const dir = mkdir();
    const old = join(dir, 'server_errors-2020-01-02.jsonl');
    writeFileSync(old, '{}\n');
    const oldMs = Date.now() - 400 * 24 * 3600 * 1000;
    utimesSync(old, new Date(oldMs), new Date(oldMs));
    process.env.ERROR_LOG_DIR = dir;
    process.env.ERROR_LOG_FILE = join(dir, 'custom.jsonl');
    const mod = await import('../../server/error_log.ts');
    const res = mod.pruneServerErrorLogs(30);
    expect(res.deleted).toBe(0);
    expect(existsSync(old)).toBe(true);
    delete process.env.ERROR_LOG_DIR;
    delete process.env.ERROR_LOG_FILE;
  });

  it('锁3：ERROR_LOG=0 或非法 keepDays 时不清理', async () => {
    const dir = mkdir();
    const old = join(dir, 'server_errors-2020-01-03.jsonl');
    writeFileSync(old, '{}\n');
    const mod = await import('../../server/error_log.ts');
    process.env.ERROR_LOG_DIR = dir;
    process.env.ERROR_LOG = '0';
    expect(mod.pruneServerErrorLogs(30).deleted).toBe(0);
    delete process.env.ERROR_LOG;
    expect(mod.pruneServerErrorLogs(0).deleted).toBe(0);      // 0 = 不清理
    expect(mod.pruneServerErrorLogs(Number.NaN).deleted).toBe(0);
    expect(existsSync(old)).toBe(true);
    delete process.env.ERROR_LOG_DIR;
  });

  it('锁4：installConsoleErrorCapture 启动时会跑一次清理', () => {
    const src = require('node:fs').readFileSync('server/error_log.ts', 'utf8');
    expect(src).toContain('pruneServerErrorLogs();');
    expect(src).toContain("ERROR_LOG_KEEP_DAYS");
    expect(src).toContain('ERROR_LOG_DIR');
  });
});
