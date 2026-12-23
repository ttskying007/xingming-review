import { describe, it, expect, beforeEach } from 'vitest';
import { createRateLimiter } from '../../server/middleware/rateLimit';

/** B878：auth redeem/verify/send 限流守门（B877 P2 缺口修复复验） */

describe('B878 auth 限流守门', () => {
  it('createRateLimiter：窗口内超限返 429，不同 IP 不互相命中', () => {
    const handler = createRateLimiter({ windowMs: 60_000, max: 2, message: '限流' });
    const call = (ip: string) => {
      const status: number[] = [];
      const res = { setHeader() {}, status(c: number) { status.push(c); return { json() {} }; } } as never;
      let nexted = false;
      handler({ ip } as never, res, () => { nexted = true; });
      return nexted ? 'next' : status[0];
    };
    expect(call('1.2.3.4')).toBe('next');
    expect(call('1.2.3.4')).toBe('next');
    expect(call('1.2.3.4')).toBe(429);
    expect(call('5.6.7.8')).toBe('next');
  });

  it('限流常量挂载形态：auth.ts 源码含 redeem/verify/send limiter 接线', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('server/routes/auth.ts', 'utf-8');
    expect(src).toContain("authRouter.post('/api/auth/redeem', redeemLimiter");
    expect(src).toContain("authRouter.post('/api/auth/verify/send', verifySendLimiter");
    expect(src).toContain('const redeemLimiter = createRateLimiter');
    expect(src).toContain('const verifySendLimiter = createRateLimiter');
  });
});
