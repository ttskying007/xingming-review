/**
 * 发布前体检 — 通用限流中间件（rateLimit）单测
 * 注：createRateLimiter 的周期清理 setInterval 已 unref，不影响测试进程退出
 */
import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import { createRateLimiter } from '../../server/middleware/rateLimit';

async function withServer(app: express.Express, fn: (base: string) => Promise<void>): Promise<void> {
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

describe('createRateLimiter 中间件', () => {
  it('窗口内超限 → 429 + Retry-After；窗口内未超限放行', async () => {
    let clock = 0;
    const limiter = createRateLimiter({ windowMs: 1000, max: 2, now: () => clock });
    const app = express();
    app.use('/api/test', limiter);
    app.get('/api/test/ping', (_req, res) => res.json({ ok: true }));

    await withServer(app, async base => {
      const r1 = await fetch(`${base}/api/test/ping`);
      expect(r1.status).toBe(200);
      const r2 = await fetch(`${base}/api/test/ping`);
      expect(r2.status).toBe(200);
      const r3 = await fetch(`${base}/api/test/ping`);
      expect(r3.status).toBe(429);
      expect(r3.headers.get('Retry-After')).toBeTruthy();
      const body = await r3.json();
      expect(body.retryAfter).toBeGreaterThan(0);

      // 窗口滑过 → 计数重置放行
      clock = 2000;
      const r4 = await fetch(`${base}/api/test/ping`);
      expect(r4.status).toBe(200);
    });
  });

  it('不同 key（IP/自定义）独立计数', async () => {
    const limiter = createRateLimiter({
      windowMs: 1000, max: 1,
      keyFn: (req) => (req.headers['x-test-key'] as string) || 'default',
    });
    const app = express();
    app.use('/api/test', limiter);
    app.get('/api/test/ping', (_req, res) => res.json({ ok: true }));

    await withServer(app, async base => {
      const h = { 'x-test-key': 'a' };
      expect((await fetch(`${base}/api/test/ping`, { headers: h })).status).toBe(200);
      expect((await fetch(`${base}/api/test/ping`, { headers: h })).status).toBe(429);
      expect((await fetch(`${base}/api/test/ping`, { headers: { 'x-test-key': 'b' } })).status).toBe(200);
    });
  });

  it('预设 RATE_LIMITS 可挂载（analyze 60/min 冒烟）', async () => {
    const { RATE_LIMITS } = await import('../../server/middleware/rateLimit');
    const app = express();
    app.use('/api/analyze', RATE_LIMITS.analyze);
    app.post('/api/analyze/x', (_req, res) => res.json({ ok: true }));
    await withServer(app, async base => {
      const resp = await fetch(`${base}/api/analyze/x`, { method: 'POST' });
      expect(resp.status).toBe(200);
    });
  });

  it('非限流路径不受影响', async () => {
    let clock = 0;
    const limiter = createRateLimiter({ windowMs: 1000, max: 1, now: () => clock });
    const app = express();
    app.use('/api/limited', limiter);
    app.get('/api/open', (_req, res) => res.json({ ok: true }));
    await withServer(app, async base => {
      const r = await fetch(`${base}/api/open`);
      expect(r.status).toBe(200);
    });
  });
});
