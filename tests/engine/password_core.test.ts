/**
 * R8 商业化 — 密码核心测试（scrypt 往返 / 恒时比较 / 标识归一 / 登录限速）
 *
 * 全部纯函数直测，限速器用工厂独立实例 + now 参数注入，不碰真实时钟。
 */

import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  isPasswordAcceptable,
  normalizeIdentifier,
  createLoginRateLimiter,
} from '../../server/password_core.ts';

describe('password_core: scrypt 哈希', () => {
  it('哈希→校验往返一致，格式自描述', () => {
    const stored = hashPassword('correct horse battery');
    expect(stored).toMatch(/^scrypt\$16384\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(verifyPassword('correct horse battery', stored)).toBe(true);
  });

  it('错误密码拒绝；同密码两次哈希盐不同', () => {
    const stored = hashPassword('password123');
    expect(verifyPassword('password124', stored)).toBe(false);
    expect(verifyPassword('', stored)).toBe(false);
    expect(hashPassword('password123')).not.toBe(stored); // 随机盐
  });

  it('格式串损坏一律 false 不抛错', () => {
    expect(verifyPassword('x', 'not-a-hash')).toBe(false);
    expect(verifyPassword('x', 'scrypt$16384$zzzz')).toBe(false);
    expect(verifyPassword('x', 'bcrypt$10$abc$def')).toBe(false);
    expect(verifyPassword('x', 'scrypt$999999999$00$00')).toBe(false); // N 越界
    expect(verifyPassword('x', '')).toBe(false);
  });

  it('isPasswordAcceptable：8-128 位门槛', () => {
    expect(isPasswordAcceptable('1234567')).toBe(false);
    expect(isPasswordAcceptable('12345678')).toBe(true);
    expect(isPasswordAcceptable('x'.repeat(128))).toBe(true);
    expect(isPasswordAcceptable('x'.repeat(129))).toBe(false);
    expect(isPasswordAcceptable(undefined as unknown as string)).toBe(false);
  });
});

describe('password_core: 标识归一化', () => {
  it('大陆手机号识别', () => {
    expect(normalizeIdentifier('13812345678')).toEqual({ kind: 'phone', value: '13812345678' });
    expect(normalizeIdentifier(' 13812345678 ')).toEqual({ kind: 'phone', value: '13812345678' });
    expect(normalizeIdentifier('23812345678')).toBeNull(); // 非 1 开头
    expect(normalizeIdentifier('1381234567')).toBeNull(); // 10 位
  });

  it('邮箱识别（小写去空白）', () => {
    expect(normalizeIdentifier(' User@Example.COM ')).toEqual({ kind: 'email', value: 'user@example.com' });
    expect(normalizeIdentifier('no-at-sign')).toBeNull();
    expect(normalizeIdentifier('a@b')).toBeNull(); // 无顶级域
    expect(normalizeIdentifier(`${'a'.repeat(250)}@b.com`)).toBeNull(); // 超长
    expect(normalizeIdentifier(123 as unknown as string)).toBeNull();
  });
});

describe('password_core: 登录失败限速（5 次锁 15 分钟）', () => {
  it('5 次失败触发锁定，锁定期给出剩余毫秒', () => {
    const rl = createLoginRateLimiter();
    const t0 = 1_000_000;
    const id = '13812345678';
    for (let i = 0; i < 4; i++) rl.recordFailure(id, t0);
    expect(rl.check(id, t0).allowed).toBe(true); // 4 次仍可试
    rl.recordFailure(id, t0); // 第 5 次触发
    const r = rl.check(id, t0 + 1000);
    expect(r.allowed).toBe(false);
    expect(r.retryAfterMs).toBe(15 * 60 * 1000 - 1000);
  });

  it('锁定期满自动解锁并重新计数', () => {
    const rl = createLoginRateLimiter();
    const t0 = 1_000_000;
    const id = 'a@b.com';
    for (let i = 0; i < 5; i++) rl.recordFailure(id, t0);
    const after = t0 + 15 * 60 * 1000 + 1;
    expect(rl.check(id, after).allowed).toBe(true);
    // 解锁后一次失败不应立即再锁
    rl.recordFailure(id, after);
    expect(rl.check(id, after).allowed).toBe(true);
  });

  it('登录成功清零；不同标识互不影响', () => {
    const rl = createLoginRateLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) rl.recordFailure('user-a', t0);
    expect(rl.check('user-a', t0).allowed).toBe(false);
    expect(rl.check('user-b', t0).allowed).toBe(true);
    rl.recordSuccess('user-a');
    expect(rl.check('user-a', t0).allowed).toBe(true);
  });
});
