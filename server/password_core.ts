/**
 * R8 商业化 — 密码核心（纯函数，零外部依赖，node:crypto 实现）
 *
 * 决策记录：沿用 license_core 惯例不引 bcrypt/argon2 新依赖，
 * scrypt（N=16384, r=8, p=1）+ 每用户随机盐；存储格式自描述便于后续升参：
 *   scrypt$<N>$<salt hex>$<hash hex>
 * 登录限速为进程内存 Map（单实例部署假设，见蓝图假设节）。
 */

import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

// ═══════════════════════════════════════
// 密码哈希
// ═══════════════════════════════════════

const SCRYPT_N = 16384;
const SALT_LEN = 16;
const KEY_LEN = 32;

/** 生成密码哈希（scrypt + 随机盐，自描述格式串） */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LEN);
  const hash = scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N });
  return `scrypt$${SCRYPT_N}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

/** 校验密码（恒时比较；格式串损坏一律 false 不抛错） */
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const parts = stored.split('$');
    if (parts.length !== 4 || parts[0] !== 'scrypt') return false;
    const n = parseInt(parts[1], 10);
    if (!Number.isInteger(n) || n < 1024 || n > 1048576) return false;
    const salt = Buffer.from(parts[2], 'hex');
    const expected = Buffer.from(parts[3], 'hex');
    if (salt.length === 0 || expected.length === 0) return false;
    const actual = scryptSync(password, salt, expected.length, { N: n });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** 密码强度门槛（注册校验用）：至少 8 位 */
export function isPasswordAcceptable(password: string): boolean {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

// ═══════════════════════════════════════
// 登录标识归一化（手机 / 邮箱）
// ═══════════════════════════════════════

export interface NormalizedIdentifier {
  kind: 'phone' | 'email';
  value: string;
}

/**
 * B4465 —— **手机号"格式正确但写法不同"不该被判非法**。
 *
 * 实测（2026-11-16 对生产 `/api/auth/register` 的变异扫描，全部止步于校验层、不创建账号）：
 * ```
 * 13800000000         → 400 验证码不正确（走到验码 = 手机号被接受）
 * +8613800000000      → 400 手机号格式不正确      ← 用户常见的粘贴写法
 * 138 0000 0000       → 400 手机号格式不正确
 * 138-0000-0000       → 400 手机号格式不正确
 * (138)0000-0000      → 400 手机号格式不正确
 * ```
 * 用户看到的只是"格式不正确"，而他填的确实是自己的手机号 ⇒ 注册被卡在这里。
 *
 * 处置：**只放宽不改严** —— 去掉空格/横线/括号与 `+86`/`86` 前缀后再按原规则判定
 * （原规则 `^1\d{10}$` 不做任何收紧，避免影响既有账号）。
 * 注意：邮箱分支**不能**过这套处理（`a-b@x.com` 的 `-` 是合法字符）。
 */
export function normalizePhoneInput(v: string): string {
  let t = v.replace(/[\s()\-]/g, '');
  if (t.startsWith('+86')) t = t.slice(3);
  else if (/^86\d{11}$/.test(t)) t = t.slice(2);
  return t;
}

/** 识别并归一化登录标识：大陆手机号 1xxxxxxxxxx 或邮箱（小写去空白）；非法返回 null */
export function normalizeIdentifier(v: unknown): NormalizedIdentifier | null {
  if (typeof v !== 'string') return null;
  const raw = v.trim().toLowerCase();
  // B4465：含 `@` 的一律按邮箱走（邮箱里 `-`/`+` 是合法字符，不能被手机号清洗吃掉）
  const s = raw.includes('@') ? raw : normalizePhoneInput(raw);
  if (/^1\d{10}$/.test(s)) return { kind: 'phone', value: s };
  // 邮箱简校验：非空本地部分@非空域名.顶级域，长度限幅防滥用
  if (s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { kind: 'email', value: s };
  return null;
}

// ═══════════════════════════════════════
// 登录失败限速（内存态）
// ═══════════════════════════════════════

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
/** B2630：锁定前剩余可尝试次数反馈阈值——仅剩 ≤2 次时响应带 attemptsLeft，避免辅助穷举 */
export const LOGIN_ATTEMPTS_LEFT_THRESHOLD = 2;

interface RateEntry {
  fails: number;
  lockedUntil: number;
}

/**
 * 登录失败限速器工厂（每标识 5 次失败锁 15 分钟）。
 * 工厂模式便于测试各自独立实例；now 参数注入便于 vitest 直测时钟。
 */
export function createLoginRateLimiter() {
  const table = new Map<string, RateEntry>();
  return {
    /** 是否允许尝试登录；锁定中返回剩余毫秒 */
    check(identifier: string, now = Date.now()): { allowed: boolean; retryAfterMs?: number } {
      const e = table.get(identifier);
      if (!e) return { allowed: true };
      if (e.lockedUntil > now) return { allowed: false, retryAfterMs: e.lockedUntil - now };
      return { allowed: true };
    },
    /** 记录一次失败；达到阈值触发锁定 */
    recordFailure(identifier: string, now = Date.now()): void {
      const e = table.get(identifier) ?? { fails: 0, lockedUntil: 0 };
      // 锁定期已过则重新计数
      if (e.lockedUntil > 0 && e.lockedUntil <= now) {
        e.fails = 0;
        e.lockedUntil = 0;
      }
      e.fails += 1;
      if (e.fails >= MAX_FAILS) {
        e.lockedUntil = now + LOCK_MS;
        e.fails = 0;
      }
      table.set(identifier, e);
    },
    /** 登录成功清零 */
    recordSuccess(identifier: string): void {
      table.delete(identifier);
    },
    /** B2598：管理员手工解锁——清除锁定态与失败计数（解锁不存在的标识为无害无操作） */
    unlock(identifier: string): void {
      table.delete(identifier);
    },
    /** B2598：查询锁定状态（解锁端点解锁前后状态展示用） */
    peek(identifier: string, now = Date.now()): { locked: boolean; fails: number; retryAfterMs?: number } {
      const e = table.get(identifier);
      if (!e) return { locked: false, fails: 0 };
      if (e.lockedUntil > now) return { locked: true, fails: e.fails, retryAfterMs: e.lockedUntil - now };
      return { locked: false, fails: e.fails };
    },
  };
}

export type LoginRateLimiter = ReturnType<typeof createLoginRateLimiter>;

// ── B2598 登录限速器进程级单例（管理员手工解锁链路依赖）────────────────
// 背景：限速器原本在 auth.ts / admin.ts 各自 createLoginRateLimiter() 实例化，
// 互不相通——管理员「手工解锁」无法触达登录路径的锁定状态。改为进程级单例：
// 登录/解锁同源读写；内存态不变（重启即全量解锁，与原行为一致，非持久化惩罚）。
let sharedLoginLimiter: LoginRateLimiter | null = null;

/** 进程级共享登录限速器（登录与 admin 解锁同源） */
export function getSharedLoginLimiter(): LoginRateLimiter {
  if (!sharedLoginLimiter) sharedLoginLimiter = createLoginRateLimiter();
  return sharedLoginLimiter;
}

/** 仅测试用：重置单例（防跨用例锁定状态泄漏） */
export function __resetSharedLoginLimiterForTest(): void {
  sharedLoginLimiter = null;
}
