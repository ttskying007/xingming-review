/**
 * B4006 — `Content-Encoding: br` 请求体 ⇒ 415 + 单行留痕，**不写**服务端错误台账
 *
 * 由日志巡检发现（2026-11-04T21:27Z, pid 54408）：
 * `POST /api/json`（**本仓无此路由**，属外部探测）带 `Content-Encoding: br`
 * ⇒ body-parser 抛 `UnsupportedMediaTypeError` ⇒ 落全局错误中间件 ⇒ 带完整堆栈写进 `server_errors`。
 * 与 B3886「我们正确拒绝了它 ≠ 这是我们的错误」同族：客户端畸形请求不该污染服务端错误计数
 * （`verify:prod` 的“近 10 分钟无真实错误”与 `patrol:log` 都读这本台账）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isUnsupportedEncodingError, mapBodyError, createBodyErrorHandler } from '../../server/body_error';

const SRC = fs.readFileSync('server/body_error.ts', 'utf8');

describe('B4006 内容编码不受支持', () => {
  it('锁1：识别两类形态（构造器名 / 报文前缀）', () => {
    expect(isUnsupportedEncodingError({ name: 'UnsupportedMediaTypeError', message: 'x' } as never)).toBe(true);
    expect(isUnsupportedEncodingError({ message: 'UnsupportedMediaTypeError: unsupported content encoding "br"' } as never)).toBe(true);
    expect(isUnsupportedEncodingError({ message: '别的错误' } as never)).toBe(false);
    expect(isUnsupportedEncodingError(null)).toBe(false);
  });

  it('锁2：映射为 415 + 单行标签', () => {
    const m = mapBodyError({ name: 'UnsupportedMediaTypeError', message: 'unsupported content encoding "br"' } as never);
    expect(m.status).toBe(415);
    expect(m.logLine).toBe('[body] 415 unsupported content encoding');
  });

  it('锁3（行为）：只 warn、不 appendError；返回 415 JSON', () => {
    const warns: string[] = [];
    const appends: string[] = [];
    const handler = createBodyErrorHandler({ warn: (l) => warns.push(l), appendError: (l) => appends.push(l) });
    let sent: { code?: number; body?: unknown } = {};
    const res = {
      headersSent: false,
      status(n: number) { sent.code = n; return { json: (b: unknown) => { sent.body = b; return b; } }; },
      end() { return undefined; },
    };
    handler(
      { name: 'UnsupportedMediaTypeError', message: 'unsupported content encoding "br"' } as never,
      { method: 'POST', url: '/api/json', headers: { 'content-length': '42' } },
      res as never,
      () => { throw new Error('不该走 next'); },
    );
    expect(sent.code).toBe(415);
    expect(String((sent.body as { error: string }).error)).toContain('内容编码不受支持');
    expect(warns.length).toBe(1);
    expect(warns[0]).toContain('POST /api/json');
    expect(appends).toEqual([]); // ← 关键：不写服务端错误台账
  });

  it('锁4（反证）：413 仍然写台账（体积异常可能是应用侧问题）', () => {
    const appends: string[] = [];
    const handler = createBodyErrorHandler({ warn: () => {}, appendError: (l) => appends.push(l) });
    const res = { headersSent: false, status: (n: number) => ({ json: (b: unknown) => b, code: n }), end: () => undefined };
    handler({ type: 'entity.too.large', status: 413, message: 'too large' } as never, { method: 'POST', url: '/x', headers: {} }, res as never, () => {});
    expect(appends.length).toBe(1);
    expect(SRC).toContain('if (mapped.status === 413) appendError(line);');
  });
});
