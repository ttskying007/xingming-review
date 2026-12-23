/**
 * B3886 — 路径编码非法（扫描器打 `/cgi-bin/%%32%65…/bin/sh`）不该进"服务端错误"台账
 *
 * 实况（2026-10-28 `prod.log`）：
 * `[uri] 400 malformed path | POST /cgi-bin/%%32%65%%32%65/…/bin/sh content-length=109`
 * —— 这是**扫描器**的路径穿越尝试，我们正确 400 掉了；但原来它同时 `appendError(line)`，
 * 于是 `server_errors-*.jsonl` 混进"客户端畸形路径"，`verify:prod` 的「近 10 分钟无真实错误」
 * 与 `patrol:log` 的错误计数都会被污染（与 B3753「降级不许写成 error」同族）。
 *
 * 现：**URI 400 只 warn 留痕**（控制台可见），**不写服务端错误台账**；413 仍写（体积异常可能是应用侧问题）。
 */
import { describe, it, expect } from 'vitest';
import { createBodyErrorHandler } from '../../server/body_error';

function makeRes() {
  const out = { status: 0, body: undefined as unknown, ended: false };
  const res = {
    headersSent: false,
    status(n: number) { out.status = n; return { json: (b: unknown) => { out.body = b; return out; } }; },
    end() { out.ended = true; return out; },
  };
  return { res, out };
}

const uriErr = Object.assign(new Error('Failed to decode param'), { name: 'URIError', status: 400 });
const bigErr = Object.assign(new Error('request entity too large'), { name: 'PayloadTooLargeError', status: 413 });

describe('B3886 URI 400 不进错误台账', () => {
  it('锁1（事故回归）：畸形路径 400 ⇒ 只 warn，不 appendError', () => {
    const warns: string[] = [];
    const appended: string[] = [];
    const handler = createBodyErrorHandler({ warn: (l) => warns.push(l), appendError: (l) => appended.push(l) });
    const { res, out } = makeRes();
    handler(uriErr, { method: 'POST', url: '/cgi-bin/%%32%65/…/bin/sh', headers: { 'content-length': '109' } }, res, () => {});
    expect(out.status).toBe(400);
    expect(warns.join(' ')).toContain('[uri] 400 malformed path'); // 控制台仍可查
    expect(appended).toEqual([]);                                // 台账干净
  });

  it('锁2：413 仍然写台账（体积异常要能追溯）', () => {
    const appended: string[] = [];
    const handler = createBodyErrorHandler({ warn: () => {}, appendError: (l) => appended.push(l) });
    const { res, out } = makeRes();
    handler(bigErr, { method: 'POST', url: '/api/x', headers: { 'content-length': '99999999' } }, res, () => {});
    expect(out.status).toBe(413);
    expect(appended.length).toBe(1);
    expect(appended[0]).toContain('[body] 413 entity too large');
  });

  it('锁3：源码口径在案（400 不写、413 写，且注释点明扫描器场景）', () => {
    const src = require('node:fs').readFileSync('server/body_error.ts', 'utf8');
    // B4006 迁移：写台账的条件从「!== 400」改成更明确的白名单「=== 413」——
    // 语义相同（400 不写），且顺带把新增的 415 也排除在外（客户端畸形压缩体）。
    expect(src).toContain('if (mapped.status === 413) appendError(line);');
    expect(src).not.toContain('mapped.status !== 400) appendError');
    expect(src).toContain('扫描器');
    expect(src).toContain('B3886');
  });
});
