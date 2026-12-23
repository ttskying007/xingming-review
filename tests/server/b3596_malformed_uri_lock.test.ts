/**
 * B3596 锁：**畸形路径（URIError）不得再当"服务端异常"刷堆栈**
 *
 * 真实日志（10-24 `server_errors`）：扫描器打
 * `/cgi-bin/%%32%65%%32%65/…/bin/sh`，Express 在路由匹配阶段解码路径失败抛
 * `URIError: Failed to decode param`。状态码其实是对的（400），但它被当作未知错误 `next(err)` 处理，
 * **带完整堆栈**写进 `server_errors` —— 和真正的服务端 bug 混在一起，把该看的淹掉。
 *
 * 处置：`body_error.ts` 识别它 → 400 JSON（`请求路径编码非法`）+ **单行**留痕（无堆栈）。
 * 顺带把这段响应逻辑从 `server.ts` 内联代码抽成 `createBodyErrorHandler()` 工厂，
 * 这样才能**起真 app 打真请求**来验证（原来只能读源码断言）。
 */
import { describe, it, expect } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { createBodyErrorHandler, mapBodyError, isMalformedUriError } from '../../server/body_error.ts';

describe('B3596 畸形路径 400', () => {
  it('锁1：纯映射——URIError 识别为 400 且日志标签是单行 [uri]', () => {
    const err = Object.assign(new URIError("Failed to decode param '/cgi-bin/%%32%65'"), { name: 'URIError' });
    expect(isMalformedUriError(err)).toBe(true);
    expect(isMalformedUriError(new Error('boom'))).toBe(false);          // 普通错误不能误判
    expect(isMalformedUriError(new URIError('other uri problem'))).toBe(false);
    const m = mapBodyError(err);
    expect(m.status).toBe(400);
    expect(m.error).toBe('请求路径编码非法');
    expect(m.logLine).toBe('[uri] 400 malformed path');
  });

  it('锁2：不影响既有分类（413 / JSON 解析失败 / 普通错误仍走原路）', () => {
    expect(mapBodyError({ type: 'entity.too.large' }).status).toBe(413);
    expect(mapBodyError({ type: 'entity.parse.failed' }).status).toBe(400);
    expect(mapBodyError(new Error('随机异常')).status).toBeUndefined();   // 交回 Express/全局捕获
  });

  it('锁3：真请求——畸形路径返回 400 JSON，且只留一行（无堆栈）', async () => {
    const lines: string[] = [];
    const warnLines: string[] = []; // B3886：畸形路径改走 warn 通道
    const app = express();
    app.get('/api/history/:id', (_req, res) => { res.json({ ok: true }); });
    app.use(createBodyErrorHandler({ appendError: (l) => lines.push(l), warn: (l) => warnLines.push(l) }));
    const srv = app.listen(0, '127.0.0.1');
    await new Promise<void>((r) => srv.once('listening', () => r()));
    const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    try {
      // 注意 Node 的 fetch 会规范化 URL → 用 http.request 拿"原样路径"
      const http = await import('node:http');
      const res = await new Promise<{ status: number; body: string }>((resolve, reject) => {
        const req = http.request(
          { host: '127.0.0.1', port: (srv.address() as AddressInfo).port, path: '/api/history/%%32%65%%32%65', method: 'GET' },
          (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve({ status: r.statusCode ?? 0, body: b })); },
        );
        req.on('error', reject);
        req.end();
      });
      expect(res.status).toBe(400);
      expect(JSON.parse(res.body).error).toBe('请求路径编码非法');
      // B3886：畸形路径（扫描器路径穿越常见形态）不再进服务端错误台账
      expect(lines).toEqual([]);
      expect(warnLines).toHaveLength(1);
      expect(warnLines[0]).toContain('[uri] 400 malformed path');
      expect(warnLines[0]).toContain('/api/history/');
      expect(warnLines[0], '留痕不得包含堆栈').not.toMatch(new RegExp(String.fromCharCode(10) + '[ ]+at '));
      expect(base).toBeTruthy();
    } finally {
      await new Promise<void>((r) => { (srv as import('node:http').Server).closeAllConnections?.(); (srv as import('node:http').Server).close(() => r()); });
    }
  });

  it('锁4：server.ts 必须注册该工厂（而不是自己重写一份分支）', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('server.ts', 'utf8');
    expect(src).toContain('app.use(createBodyErrorHandler(');
    expect(src).toContain('appendError: (line) => appendServerError(line)');
    expect(src, '不应保留旧的内联 mapBodyError 中间件').not.toContain('const mapped = mapBodyError(err)');
  });
});
