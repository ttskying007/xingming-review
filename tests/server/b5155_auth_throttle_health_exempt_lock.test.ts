/**
 * B5155 —— **一次审计把自己的 IP 封了 10 分钟，连 `/api/health` 都拿不到**
 *
 * 现场（本机 2026-11-27，做「未鉴权访问矩阵」时）：
 * ```
 * 118 个路由中 60 秒内产生 33 个 401
 * ⇒ auth_throttle：「同 IP 20 个 401 / 60s ⇒ 封禁 600s」
 * ⇒ 之后连 GET /api/health 都是 429 {"error":"Too Many Requests"}
 * ⇒ 后续 107 个路由全是 429 —— **矩阵结论全是假的**
 * ```
 *
 * 这不只是"审计把自己坑了"：`patrol:health` 与 `verify:prod` 都读 `/api/health`，
 * 一个过期 token 的客户端重试循环（每次 401）就能让**监控把"被封"读成"站点不可用"**，
 * 而同一出口 IP 后面的所有人都被一起锁 10 分钟。
 *
 * 处置：`/api/health`（+ `/healthz`）与 `OPTIONS` 预检**不参与封禁**；
 * 封禁策略本身不变（20 次 401 / 60s ⇒ 10 分钟），**不排除任何带数据的路由**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createAuthFailThrottle } from '../../server/middleware/auth_throttle.ts';

const SRC = fs.readFileSync('server/middleware/auth_throttle.ts', 'utf8');

type H = (req: unknown, res: unknown, next: () => void) => void;

/** 造一个最小 req/res（只实现中间件真正用到的字段） */
function makeCtx(method: string, path: string, ip = '10.0.0.1') {
  const res: { statusCode: number; listeners: Record<string, Array<() => void>>; on: (e: string, cb: () => void) => void; status: (c: number) => { json: (b: unknown) => void }; body?: unknown } = {
    statusCode: 0,
    listeners: {},
    on(e, cb) { (this.listeners[e] = this.listeners[e] ?? []).push(cb); },
    status(c) { this.statusCode = c; return { json: (b) => { this.body = b; } }; },
  };
  const finish = () => (res.listeners.finish ?? []).forEach((cb) => cb());
  const req = { method, path, socket: { remoteAddress: ip }, ip };
  return { req, res, finish };
}

/** 打一次 401（走完整 finish 回调，让节流记数） */
function fail401(h: H, path = '/api/cases') {
  const c = makeCtx('GET', path);
  let nexted = false;
  h(c.req, c.res, () => { nexted = true; });
  c.res.statusCode = 401;
  c.finish();
  return nexted;
}

/** 打一次普通请求，返回是否被 429 拦下 */
function probe(h: H, path: string, method = 'GET') {
  const c = makeCtx(method, path);
  let nexted = false;
  h(c.req, c.res, () => { nexted = true; });
  return { nexted, status: c.res.statusCode, body: c.res.body };
}

describe('B5155 封禁不得连坐健康探针', () => {
  it('① 阈值仍是 20 次 401 ⇒ 之后普通路由被 429（策略没被放宽）', () => {
    const h = createAuthFailThrottle({ max: 5, windowMs: 60_000, banMs: 600_000 }) as unknown as H;
    for (let i = 0; i < 5; i++) expect(fail401(h)).toBe(true);
    const after = probe(h, '/api/cases');
    expect(after.nexted).toBe(false);
    expect(after.status).toBe(429);
  });

  it('② 反证·封禁期间 `/api/health` 仍然放行（本批核心）', () => {
    const h = createAuthFailThrottle({ max: 3, windowMs: 60_000, banMs: 600_000 }) as unknown as H;
    for (let i = 0; i < 3; i++) fail401(h);
    expect(probe(h, '/api/cases').status).toBe(429);      // 普通路由被拦
    for (const p of ['/api/health', '/api/health/', '/healthz']) {
      const r = probe(h, p);
      expect(r.nexted, `${p} 必须放行`).toBe(true);
      expect(r.status).toBe(0);
    }
  });

  it('③ 反证·`OPTIONS` 预检不参与封禁也不计数', () => {
    const h = createAuthFailThrottle({ max: 3, windowMs: 60_000, banMs: 600_000 }) as unknown as H;
    for (let i = 0; i < 3; i++) fail401(h);
    const opt = probe(h, '/api/cases', 'OPTIONS');
    expect(opt.nexted).toBe(true);
  });

  it('④ 口径：只豁免探针/预检，**不豁免任何带数据的路由**', () => {
    const p = 'server/middleware/auth_throttle.ts';
    const src = fs.readFileSync(p, 'utf8');
    const m = /const EXEMPT_PATHS = new Set\(\[([^\]]+)\]\)/.exec(src);
    expect(m, '必须用显式白名单而不是模糊前缀').toBeTruthy();
    const list = m![1].split(',').map((x) => x.trim()).filter(Boolean);
    expect(list.length).toBeGreaterThan(0);
    for (const item of list) {
      expect(item).toMatch(/health/i);                   // 白名单里只允许健康探针
    }
    expect(src).toContain("req.method === 'OPTIONS'");
  });

  it('⑤ 源码口径：封禁策略参数未变（20 / 60s / 600s 的默认值仍在）', () => {
    expect(SRC).toContain('options.max ?? 20');
    expect(SRC).toContain('options.windowMs ?? 60_000');
    expect(SRC).toContain('options.banMs ?? 600_000');
  });
});
