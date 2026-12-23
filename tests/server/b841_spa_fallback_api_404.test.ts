import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import type { Server } from 'http';

/** B841：SPA fallback 对 /api/* 诚实 404 守门（复刻 server.ts 生产 fallback 分支） */
function buildApp(): express.Express {
  const app = express();
  // 与 server.ts L1731+ 生产 fallback 同构
  app.get('*', (req, res) => {
    const p = req.path;
    if (p.startsWith('/api/') || p === '/api') {
      return void res.status(404).json({ error: '接口不存在' });
    }
    if (p.startsWith('/assets/') || p.startsWith('/cesium/') || p.startsWith('/favicon')) {
      return void res.status(404).json({ error: '资源不存在' });
    }
    res.setHeader('Cache-Control', 'no-cache');
    return void res.status(200).send('<!DOCTYPE html><html id="spa-shell"></html>');
  });
  return app;
}

describe('B841 SPA fallback API 诚实 404', () => {
  let srv: Server;
  let base: string;
  beforeAll(async () => {
    const app = buildApp();
    await new Promise<void>(r => { srv = app.listen(0, () => r()); });
    const addr = srv.address();
    base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
  });
  afterAll(async () => {
    await new Promise<void>(r => srv.close(() => r()));
  });

  it('/api/.env 返回 404 JSON 而非 200 HTML', async () => {
    const res = await fetch(`${base}/api/.env`);
    const text = await res.text();
    expect(res.status).toBe(404);
    expect(JSON.parse(text).error).toBe('接口不存在');
    expect(text).not.toContain('<html');
  });

  it('/api/v1/.env 与 /api 前缀变体均 404', async () => {
    for (const p of ['/api/v1/.env', '/api/v3/.env', '/api/session/reset_password']) {
      const res = await fetch(`${base}${p}`);
      expect(res.status).toBe(404);
    }
  });

  it('普通前端路由仍回 SPA 壳 200', async () => {
    const res = await fetch(`${base}/#panel`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('spa-shell');
  });

  it('/assets/ 静态路径 404 JSON', async () => {
    const res = await fetch(`${base}/assets/no.js`);
    expect(res.status).toBe(404);
  });
});
