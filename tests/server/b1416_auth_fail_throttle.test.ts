/**
 * B1416 永久锁：401 失败自动节流（凭据扫描防护）。
 *
 * 背景：user_activity-20260923 实测单 IP 49 分钟 77 笔 401（/api/fs/exec、
 * /api/graphql 内省、/api/v1/settings 等配置探测，均不在 B1105 黑名单内），
 * 鉴权 401 后无节流 → 凭据爆破/指纹扫描不受限。
 *
 * 语义：同 IP 滑窗内 401 >= max(20) → 进入 banMs(10min) 冷却，冷却内请求
 * 直接 429（挂载于 body 解析之前，零解析零日志成本）；窗口惰性过期；
 * 200 响应不计数；不同 IP 互不影响。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import type { Request, Response, NextFunction } from 'express';
import { createAuthFailThrottle } from '../../server/middleware/auth_throttle.ts';

/** 构造带 finish 事件的 mock res（Express res 是 EventEmitter） */
function makeRes(status: number): Response {
  const res = new EventEmitter() as unknown as Response;
  (res as unknown as { statusCode: number }).statusCode = status;
  (res as unknown as { status(code: number): Response }).status = (code: number) => {
    (res as unknown as { statusCode: number }).statusCode = code;
    return res;
  };
  (res as unknown as { json(b: unknown): Response }).json = () => res;
  return res;
}

function makeReq(ip: string): Request {
  return { socket: { remoteAddress: ip } } as unknown as Request;
}

/** 模拟一次请求：返回 middleware 是否放行（next 调用）与响应状态 */
function run(throttle: ReturnType<typeof createAuthFailThrottle>, ip: string, status: number): { passed: boolean; responded?: number } {
  let passed = false;
  let responded: number | undefined;
  const res = makeRes(status);
  const next: NextFunction = () => { passed = true; };
  (res as unknown as { json(b: unknown): Response }).json = (b: unknown) => {
    responded = (res as unknown as { status(code: number): Response; statusCode: number }).statusCode ?? status;
    return res;
  };
  const origStatus = (res as unknown as { status(code: number): Response }).status;
  (res as unknown as { status(code: number): Response }).status = (code: number) => {
    responded = code;
    return origStatus(code);
  };
  throttle(makeReq(ip), res, next);
  // 模拟响应结束（放行后由真实链路写状态；这里直接按入参 status 触发 finish）
  (res as unknown as { statusCode: number }).statusCode = status;
  res.emit('finish');
  return { passed, responded };
}

describe('B1416 401 失败自动节流', () => {
  it('锁1：同 IP 滑窗 401 达阈值（20）→ 第 21 笔请求直接 429 不放行', () => {
    const throttle = createAuthFailThrottle(); // 默认 max=20
    // 前 20 笔 401 正常放行（真实链路返回 401）
    for (let i = 0; i < 20; i++) {
      const r = run(throttle, '9.9.9.9', 401);
      expect(r.passed, `第 ${i + 1} 笔 401 应放行`).toBe(true);
    }
    // 第 21 笔请求（任何路径）→ 429 早拒
    const r21 = run(throttle, '9.9.9.9', 200);
    expect(r21.passed).toBe(false);
    expect(r21.responded).toBe(429);
  });

  it('锁2：200 成功响应不计数——成功登录后不影响正常用户', () => {
    const throttle = createAuthFailThrottle();
    for (let i = 0; i < 20; i++) {
      const r = run(throttle, '8.8.8.8', 200);
      expect(r.passed).toBe(true);
    }
    // 全部 200，永不封禁
    const r = run(throttle, '8.8.8.8', 200);
    expect(r.passed).toBe(true);
    expect(r.responded).toBeUndefined();
  });

  it('锁3：不同 IP 互不影响（per-IP 隔离）', () => {
    const throttle = createAuthFailThrottle();
    for (let i = 0; i < 20; i++) run(throttle, '7.7.7.1', 401);
    // 7.7.7.1 已封禁
    expect(run(throttle, '7.7.7.1', 200).passed).toBe(false);
    // 7.7.7.2 不受影响
    expect(run(throttle, '7.7.7.2', 401).passed).toBe(true);
  });

  it('锁4：封禁惰性过期（banMs 短窗口后解封）', async () => {
    const throttle = createAuthFailThrottle({ max: 3, windowMs: 60_000, banMs: 30 });
    for (let i = 0; i < 3; i++) run(throttle, '6.6.6.6', 401);
    expect(run(throttle, '6.6.6.6', 200).passed).toBe(false); // 已封
    await new Promise((r) => setTimeout(r, 50));
    expect(run(throttle, '6.6.6.6', 200).passed).toBe(true); // 惰性解封
  });

  it('锁5：源码锁——server.ts 挂载于 scan_blocker 之后、activityLog 之前（429 早拒零日志成本）', () => {
    const src = readFileSync(new URL('../../server.ts', import.meta.url), 'utf-8');
    expect(src).toContain('createAuthFailThrottle');
    const idxThrottle = src.indexOf('app.use(authFailThrottle)');
    const idxScan = src.indexOf('app.use(createScanBlocker())');
    const idxLog = src.indexOf('app.use(activityLogMiddleware)');
    expect(idxThrottle).toBeGreaterThan(idxScan);
    expect(idxThrottle).toBeLessThan(idxLog); // 活动日志之前，429 零日志 IO 成本
  });
});
