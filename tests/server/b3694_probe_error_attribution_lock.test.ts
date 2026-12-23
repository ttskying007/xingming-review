/**
 * B3694 锁：**我自己的验收探针不许把自己的发布门禁打红**
 *
 * 由来（2026-10-25 实况）：用探针账号对生产跑端到端验证（真实 `/api/analyze` → `/api/interpret`），
 * 故意发两个缺字段请求 → 服务端如实回 500 并落盘 → `verify:prod` 第 ⑥ 条立刻变红（5/6）。
 * 闸门是对的（那两条确实是 500），但它分不清"我的探针"和"真实用户"。
 *
 * 处置：`server_errors` 落盘时带请求身份（`req.userId/deviceId/probe`，AsyncLocalStorage），
 * `splitRecentErrors` 把**明确归因到探针**的行忽略；**归因不到（没有 req 字段）一律算真实错误**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isProbeAttributedRow, splitRecentErrors } from '../../scripts/lib/prod_check_rules.mjs';
import { runWithRequestContext, currentRequestContext, isProbeContext } from '../../server/request_context.ts';
import { appendServerError, serverErrorLogPath } from '../../server/error_log.ts';

const ROW = (over: Record<string, unknown> = {}) => ({ ts: Date.now(), text: 'Verification Error:', ...over });

describe('B3694 探针错误归因', () => {
  it('锁1：probe:true / 探针账号 / probe- 设备前缀 → 归因到探针（可忽略）', () => {
    expect(isProbeAttributedRow(ROW({ req: { probe: true } }))).toBe(true);
    expect(isProbeAttributedRow(ROW({ req: { userId: 'u_mv1yg78j_ip1kp9tu' } }))).toBe(true);
    expect(isProbeAttributedRow(ROW({ req: { deviceId: 'probe-b3694' } }))).toBe(true);
  });

  it('锁2：**归因不到 → 算真实错误**（这条机制不许变成藏问题的通道）', () => {
    expect(isProbeAttributedRow(ROW())).toBe(false);                                   // 老日志没有 req
    expect(isProbeAttributedRow(ROW({ req: { path: 'POST /api/verify' } }))).toBe(false);  // 有路径但没身份
    expect(isProbeAttributedRow(ROW({ req: { userId: 'u_13738318316', probe: false } }))).toBe(false);
  });

  it('锁3：splitRecentErrors 只把"明确探针"的行剔除，真实错误仍留在 real 里', () => {
    const now = Date.now();
    const rows = [
      ROW({ ts: now, text: 'Verification Error:', req: { probe: true } }),                 // 探针 → 忽略
      ROW({ ts: now, text: 'LLM Interpretation Error:', req: { deviceId: 'probe-x' } }),   // 探针 → 忽略
      ROW({ ts: now, text: 'Real User Boom' }),                                            // 归因不到 → real
      ROW({ ts: now, text: '[uri] 400 malformed path | POST /cgi-bin/…' }),                // 良性（扫描器）
    ];
    const { real, benign, total } = splitRecentErrors(rows, now - 60_000);
    expect(total).toBe(4);
    expect(real.map((r: { text: string }) => r.text)).toEqual(['Real User Boom']);
    expect(benign).toBe(3);
  });

  it('锁4：落盘时**真的**带上 req（行为锁：在请求作用域里 append 后回读文件）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3694-'));
    const file = path.join(dir, 'err.jsonl');
    const prev = process.env.ERROR_LOG_FILE;
    process.env.ERROR_LOG_FILE = file;
    try {
      expect(currentRequestContext()).toBeUndefined();
      runWithRequestContext({ userId: 'u_mv1yg78j_ip1kp9tu', deviceId: 'probe-t', ua: 'node', path: 'POST /api/verify' }, () => {
        appendServerError('Verification Error:', new Error('boom'));
      });
      appendServerError('outside context');     // 作用域外 → 不应带 req
      const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
      expect(rows[0].req).toMatchObject({ userId: 'u_mv1yg78j_ip1kp9tu', deviceId: 'probe-t', probe: true });
      expect(rows[1].req).toBeUndefined();
      expect(serverErrorLogPath()).toBe(file);
    } finally {
      if (prev === undefined) delete process.env.ERROR_LOG_FILE; else process.env.ERROR_LOG_FILE = prev;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁5：isProbeContext 口径与 B3662/B3688 一致（账号 / 设备前缀 / 无头浏览器）', () => {
    const users = new Set(['u_mv1yg78j_ip1kp9tu']);
    const prefixes = ['probe-'];
    expect(isProbeContext({ userId: 'u_mv1yg78j_ip1kp9tu' }, users, prefixes)).toBe(true);
    expect(isProbeContext({ deviceId: 'probe-z' }, users, prefixes)).toBe(true);
    expect(isProbeContext({ ua: 'Mozilla/5.0 HeadlessChrome/141' }, users, prefixes)).toBe(true);
    expect(isProbeContext({ userId: 'u_13738318316', ua: 'Mozilla/5.0 Chrome/141' }, users, prefixes)).toBe(false);
    expect(isProbeContext(undefined, users, prefixes)).toBe(false);
  });

  it('锁6：verify:prod 输出会说明"探针归因错误"被忽略（能力锁）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');
    expect(src).toContain('探针归因错误');
  });
});
