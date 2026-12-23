/**
 * B4026 — **请求归因（B3694）真的生效吗**？—— 用最小 express 复现 ALS 传播
 *
 * 起因（B4025 实测）：发一个 45MB body 打 `/api/interpret`（40mb parser ⇒ 413），
 * `server_errors-*.jsonl` 落下的行是：
 *   `{"ts":…,"pid":…,"text":"[body] 413 entity too large | POST /api/interpret content-length=45000000"}`
 * —— **没有 `req:{userId,probe,path}`**，而 B3694 的设计是"每行都带请求身份"。
 *
 * 本锁先用最小 express 复现 ALS 传播链（context → body parser → 错误中间件），
 * 确认「机制本身可用」，从而把问题定位到 server.ts 的注册顺序/包装上。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import {
  currentRequestContext,
  runWithRequestContext,
  readProbeName,
} from '../../server/request_context.ts';

describe('B4026 请求上下文（AsyncLocalStorage）传播', () => {
  it('锁1（机制）：runWith 内同步 / await 之后都能读到同一 ctx', async () => {
    const ctx = { userId: 'u_1', deviceId: 'dev_1', path: 'GET /x' };
    const seen: Array<string | undefined> = [];
    await runWithRequestContext(ctx, async () => {
      seen.push(currentRequestContext()?.userId);
      await new Promise((r) => setTimeout(r, 5));
      seen.push(currentRequestContext()?.userId);
    });
    expect(seen).toEqual(['u_1', 'u_1']);
    expect(currentRequestContext()).toBeUndefined(); // 出了作用域就没有
  });

  it('锁2（真实链路）：context 中间件 → body parser 413 → 错误中间件，仍能读到 ctx', async () => {
    const app = express();
    app.use((req: any, _res: any, next: any) => {
      runWithRequestContext(
        { userId: 'u_2', deviceId: 'dev_2', path: `${req.method} ${req.path}`, ua: req.headers['user-agent'], probeName: readProbeName(req.headers) },
        () => next(),
      );
    });
    app.post('/big', express.json({ limit: '1kb' }), (_req, res) => res.json({ ok: true }));
    // 错误中间件（模拟 createBodyErrorHandler 的 appendError 路径）
    const captured: Array<{ hasCtx: boolean; userId?: string; path?: string }> = [];
    app.use((err: any, _req: any, res: any, _next: any) => {
      const ctx = currentRequestContext();
      captured.push({ hasCtx: !!ctx, userId: ctx?.userId, path: ctx?.path });
      res.status(err?.status ?? 500).json({ error: 'x' });
    });

    const srv = app.listen(0, '127.0.0.1');
    await new Promise<void>((r) => srv.on('listening', () => r()));
    const port = (srv.address() as { port: number }).port;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/big`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pad: 'x'.repeat(4000) }),
      });
      expect(r.status).toBe(413);
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
    }
    expect(captured.length).toBe(1);
    expect(captured[0]).toEqual({ hasCtx: true, userId: 'u_2', path: 'POST /big' });
  });

  it('锁3（server.ts 注册顺序）：context 中间件必须在**所有** body parser 之前（含 40mb 大 body 路由）', () => {
    const NL = String.fromCharCode(10);
    const src = fs.readFileSync('server.ts', 'utf8');
    // 剥注释再找位置（注释里会提到这些字符串）
    const lines = src.split(NL);
    const codeOnly = (needle: string) => {
      for (let i = 0; i < lines.length; i += 1) {
        const code = lines[i].split('//')[0];
        if (code.includes(needle)) return i;
      }
      return -1;
    };
    const iCtx = codeOnly('runWithRequestContext(');
    const iReportBody = codeOnly('express.json({ limit: "40mb" })');
    const iRoundtable = codeOnly('express.json({ limit: "20mb" })');
    const iJson = codeOnly('express.json({ limit: "10mb" })');
    const iErr = codeOnly('createBodyErrorHandler(');
    expect(iCtx).toBeGreaterThan(0);
    // B4026：40mb/20mb 这两类 parser 比全局 10mb **更早**注册，漏掉它们就等于“大 body 的 413 没归因”
    expect(iReportBody).toBeGreaterThan(iCtx);
    expect(iRoundtable).toBeGreaterThan(iCtx);
    expect(iJson).toBeGreaterThan(iCtx);
    expect(iErr).toBeGreaterThan(iJson);
  });

  it('锁4：413 的落盘路径确实调用了 appendServerError（否则“没归因”其实是“没写”）', () => {
    const body = fs.readFileSync('server/body_error.ts', 'utf8');
    expect(body).toContain('if (mapped.status === 413) appendError(line)');
    const server = fs.readFileSync('server.ts', 'utf8');
    expect(server).toContain('createBodyErrorHandler({ appendError: (line) => appendServerError(line) })');
  });
});
