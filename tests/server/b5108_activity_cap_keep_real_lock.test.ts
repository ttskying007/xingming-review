/**
 * B5108 —— **别让自家探针把真实用户的日志挤掉**
 *
 * `flushActivityQueue()` 有 50MB/天 的上限（B-早期为防止日志写满磁盘而加）。
 * 但原实现超限后**只保留 `type:"safety"`**，其余一律丢弃 —— 包括**真实用户**的 request/calc/stay。
 *
 * 实测（`user_activity-20261119.jsonl`）：41.7MB / 24,800 行里
 * `ua=node` **14,865 行（60%）**、`/api/dem/elevation` **10,986 行（44%）** —— 都是自家探针。
 * ⇒ 探针一多，**先被丢掉的恰恰是真实用户那条**（而真实用户数据是不可再生的）。
 *
 * 本批改为三级优先：`safety` 恒留 → **非探针行**保留 → 探针行丢弃。
 * 口径与日志分析工具一致：探针自报 `probe: true`（`x-probe` / `x-probe-name` / `__probe=1`）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let dir = '';
let store: typeof import('../../server/data_store.ts');

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b5108-'));
  process.env.ACTIVITY_LOG_DIR = dir;
  delete process.env.ACTIVITY_LOG_DISABLED;
  vi.resetModules();
  store = await import('../../server/data_store.ts');
});

afterEach(() => {
  delete process.env.ACTIVITY_LOG_DIR;
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
});

/** 把当天的日志文件“撑”到上限之上（稀疏文件，不真写 50MB） */
function blowpastCap() {
  const file = store.activityFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '');
  fs.truncateSync(file, 50 * 1024 * 1024 + 1);
  return file;
}

describe('B5108 超上限时按来源分级保留', () => {
  it('① 超限后：safety + 真实用户 保留，**探针行被丢弃**', () => {
    const file = blowpastCap();
    store.recordActivity('safety', { userId: 'u1', path: 'safety-check' } as never);
    store.recordActivity('request', { userId: 'real-1', path: 'GET /api/calculate', status: 200 } as never);
    store.recordActivity('request', { userId: 'probe-x', path: 'GET /api/dem/elevation', status: 200, probe: true } as never);
    store.recordActivity('stay', { userId: 'real-2', payload: { page: 'overview' } } as never);

    const written = store.flushActivityQueue();
    expect(written).toBe(3); // safety + 2 条真实

    const tail = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-3).join('\n');
    expect(tail).toContain('"type":"safety"');
    expect(tail).toContain('real-1');
    expect(tail).toContain('real-2');
    expect(tail).not.toContain('probe-x'); // 探针被丢
  });

  it('② 反证·未超限时**全部写入**（含探针）—— 机制只在超限时生效', () => {
    const file = store.activityFilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '');
    store.recordActivity('request', { userId: 'real-1', path: 'GET /api/calculate', status: 200 } as never);
    store.recordActivity('request', { userId: 'probe-x', path: 'GET /api/dem/elevation', status: 200, probe: true } as never);
    expect(store.flushActivityQueue()).toBe(2);
    const body = fs.readFileSync(file, 'utf8');
    expect(body).toContain('real-1');
    expect(body).toContain('probe-x');
  });

  it('③ 反证·只有探针时不会写任何东西（safety 也没有）', () => {
    const file = blowpastCap();
    const before = fs.statSync(file).size;
    store.recordActivity('request', { userId: 'probe-1', path: 'GET /x', status: 200, probe: true } as never);
    expect(store.flushActivityQueue()).toBe(0);
    expect(fs.statSync(file).size).toBe(before); // 文件没被追加
  });

  it('④ 源码口径：判定只认 `"probe":true`（与日志分析工具同一判据）', () => {
    const src = fs.readFileSync('server/data_store.ts', 'utf8');
    expect(src).toContain("l.includes('\"probe\":true')");
    expect(src).toContain("l.includes('\"type\":\"safety\"')");
    // 旧的一刀切文案不许复活
    expect(src).not.toContain('非安全日志已丢弃`');
  });
});
