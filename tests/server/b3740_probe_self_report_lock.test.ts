/**
 * B3740 — **脚本探针要自报身份，否则它会把发布门禁打红**
 *
 * 实测（2026-10-26）：`server_errors` 今日只有 1 条（扫描器良性），
 * 但 `user_activity` 里 **463 条 400 全是我自己的入参扫描脚本**（UA 只有裸 `node`），
 * 而 `isProbeContext` **一条都认不出来**（它只认探针账号 / `probe-` 设备号 / HeadlessChrome）。
 * 一旦这些脚本撞出 500，`verify:prod` 第⑥条会直接判红——**我自己的验收动作污染我自己的门禁**。
 *
 * 处置：只认**显式自报** `x-probe-name`。**不按 `node` UA 判**——三方服务端对接也是 node UA，
 * 把它当探针等于把真实故障藏掉（B3694 归因不到一律从严）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runWithRequestContext, readProbeName, isProbeContext } from '../../server/request_context.ts';
import { appendServerError } from '../../server/error_log.ts';

let dir = '';
const savedEnv = { ...process.env };

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3740-'));
  process.env.ERROR_LOG_FILE = path.join(dir, 'server_errors-test.jsonl');
});

afterEach(() => {
  process.env = { ...savedEnv };
  fs.rmSync(dir, { recursive: true, force: true });
});

const readLines = () => fs.readFileSync(process.env.ERROR_LOG_FILE!, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));

describe('B3740 脚本探针自报身份', () => {
  /**
   * B4388 —— 本锁按**能力**迁移：原来这里断言 `'  smoke-prod  '` 被接受（修剪空白），
   * 但那正是"任意名字都算探针"的形态 —— `server_errors` 的 `req.probe` 由它决定、`verify:prod` 会忽略探针行，
   * 于是任何人发这个头就能让真错误被跳过。现在判据收紧到本仓约定（`probe-*` / `b####`），
   * 能力保留为：**合规名接受（含首尾空白修剪）、其它一律 undefined**。
   */
  it('锁1：合法探针名被接受（含修剪空白），非法名（不合约定/注入/超长/空）一律拒绝', () => {
    expect(readProbeName({ 'x-probe-name': 'b3709-sweep' })).toBe('b3709-sweep');
    expect(readProbeName({ 'x-probe-name': '  probe-smoke-sweep  ' })).toBe('probe-smoke-sweep');
    // B4388 反证：非本仓命名的自报名不再被信任（原实现接受 'smoke-prod'）
    expect(readProbeName({ 'x-probe-name': 'smoke-prod' })).toBeUndefined();
    expect(readProbeName({ 'x-probe-name': 'a\n[b]' })).toBeUndefined();
    expect(readProbeName({ 'x-probe-name': 'x'.repeat(41) })).toBeUndefined();
    expect(readProbeName({ 'x-probe-name': '' })).toBeUndefined();
    expect(readProbeName({})).toBeUndefined();
  });

  it('锁2：自报名 → 判为探针；**裸 node UA 不算探针**（防真实故障被藏）', () => {
    const ids = new Set<string>([]);
    const prefixes: string[] = [];
    expect(isProbeContext({ ua: 'node', probeName: 'b3709-sweep' }, ids, prefixes)).toBe(true);
    expect(isProbeContext({ ua: 'node' }, ids, prefixes)).toBe(false);
    expect(isProbeContext({ ua: 'node' }, ids, prefixes)).toBe(false);
  });

  it('锁3：落盘带 probe=true 与 probeName（可区分是哪一个脚本）', () => {
    runWithRequestContext({ ua: 'node', path: 'POST /api/analyze', probeName: 'b3709-sweep' }, () => {
      appendServerError('B3740 自检：探针造的错误');
    });
    const [row] = readLines();
    expect(row.req.probe).toBe(true);
    expect(row.req.probeName).toBe('b3709-sweep');
  });

  it('锁4：未自报 → probe=false（归因不到从严），且不带 probeName 字段', () => {
    runWithRequestContext({ ua: 'node', path: 'POST /api/analyze' }, () => {
      appendServerError('B3740 自检：无身份的 node 请求');
    });
    const [row] = readLines();
    expect(row.req.probe).toBe(false);
    expect(row.req.probeName).toBeUndefined();
  });

  it('锁5：扫描探针与生产冒烟都必须自报（源头锁）', () => {
    const sweep = fs.readFileSync(path.join(process.cwd(), 'scripts', 'probe_b3709_post_endpoints_sweep.mjs'), 'utf8');
    expect(sweep).toContain("'x-probe-name'");
    const smoke = fs.readFileSync(path.join(process.cwd(), 'scripts', 'smoke_prod.mjs'), 'utf8');
    expect(smoke).toContain('PROBE_NAME');
  });

  it('锁6：server.ts 必须把 x-probe-name 接进请求作用域（否则机制是死代码）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(s).toContain('readProbeName');
    expect(s).toContain('probeName: readProbeName(');
  });
});
