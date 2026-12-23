/**
 * B3792 — 服务端日志**每行要有时间**
 *
 * `server/data/prod.log` 是最主要的排查资产，但每行都没时间：想问「这次启动花了多久」
 * 「350 行 shutdown 分别是什么时候」「这条 dem 日志是刚才还是三小时前」都只能靠行序猜，
 * 而多进程/多次重启写同一文件时行序根本不可信。
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { installLogTimestamps, getLogTimestampProbe } from '../../server/log_timestamp';

const ISO = /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] /;

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { __xmsyLogTsInstalled?: boolean }).__xmsyLogTsInstalled;
});

describe('B3792 日志时间戳', () => {
  it('锁1（行为）：首行带 ISO 时间戳，多行消息逐行加（grep 任一行都能看出时间）', () => {
    const seen: string[] = [];
    vi.spawnSync; // no-op 保持 lint happy
    const orig = console.log;
    // 先清掉可能已挂的标记，再挂一次；用 spy 拦最终输出
    delete (globalThis as { __xmsyLogTsInstalled?: boolean }).__xmsyLogTsInstalled;
    const spy = vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => { seen.push(String(a[0])); });
    try {
      expect(installLogTimestamps()).toBe(true);
      console.log('first line\nsecond line');
    } finally {
      console.log = orig;
      spy.mockRestore();
    }
    const lines = seen.join('\n').split('\n');
    expect(lines[0]).toMatch(ISO);
    expect(lines[0]).toContain('first line');
    expect(lines[1]).toMatch(ISO);
    expect(lines[1]).toContain('second line');
  });

  it('锁2（行为）：多参数按 util.format 语义拼接（%s/%d 不被吃掉）', () => {
    const seen: string[] = [];
    const origLog = console.log;
    delete (globalThis as { __xmsyLogTsInstalled?: boolean }).__xmsyLogTsInstalled;
    const spy = vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => { seen.push(String(a[0])); });
    try {
      installLogTimestamps();
      console.log('[dem] source=%s ms=%d', 'copernicus', 123);
    } finally {
      console.log = origLog; spy.mockRestore();
    }
    expect(seen[0]).toContain('source=copernicus ms=123');
    expect(seen[0]).toMatch(ISO);
  });

  it('锁3（行为）：已带时间戳的行不重复加（幂等）', () => {
    const probe = getLogTimestampProbe();
    const once = probe('hello');
    expect(once).toMatch(ISO);
    expect(probe(once)).toBe(once);
  });

  it('锁4（行为）：XMSY_LOG_TS=0 时完全不挂（机器解析场景）', () => {
    const prev = process.env.XMSY_LOG_TS;
    process.env.XMSY_LOG_TS = '0';
    delete (globalThis as { __xmsyLogTsInstalled?: boolean }).__xmsyLogTsInstalled;
    try {
      expect(installLogTimestamps()).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.XMSY_LOG_TS; else process.env.XMSY_LOG_TS = prev;
    }
  });

  it('锁5：server.ts 里**第一件事**就是挂时间戳（早于错误捕获与任何业务输出）', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('server.ts', 'utf8');
    const iTs = src.indexOf('installLogTimestamps();');
    const iErr = src.indexOf('installConsoleErrorCapture();');
    const iConfig = src.indexOf('assertProductionConfig();');
    expect(iTs).toBeGreaterThan(0);
    expect(iErr).toBeGreaterThan(iTs);
    expect(iConfig).toBeGreaterThan(iTs);
  });
});
