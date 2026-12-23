/**
 * R12 注册验证码模块 — 邮箱 / 短信验证码生成、发送、校验（进程级内存）
 *
 * 设计：
 *  - 验证码 6 位数字，TTL 10 分钟，一次性消耗（校验通过即删除）；
 *  - 同目标重发间隔 60s（防短信轰炸）；校验失败 5 次锁定（防暴力枚举）；
 *  - 发送走后台配置的 HTTP 通道模板（config.json 的 email.httpUrl / sms.httpUrl，
 *    POST JSON { to, code, from }，10s 超时）；通道未配置 → 错误提示引导后台配置；
 *  - 服务重启验证码失效（内存态，可接受：验证码为短生命期一次性凭证）。
 *
 * 安全：验证码仅存服务端内存，不落库、不下发前端；日志不打印验证码明文。
 */

import { randomInt } from 'node:crypto';
import type { ChannelConfig, LogtoConfig } from './config_store.ts';
import { sendEmailVerifyCode, verifyEmailCode, LogtoError, type LogtoCredential } from './logto_client.ts';

export type VerifyChannel = 'email' | 'sms';

interface CodeEntry {
  code: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
}

/** 进程级验证码表（key = `${channel}:${to}`） */
const codes = new Map<string, CodeEntry>();

/** Logto 通道最近成功发送时间（key = `${channel}:${to}`；验证码本体由 Logto 持有，本地只记成功节流） */
const logtoSentAt = new Map<string, number>();

const CODE_TTL_MS = 10 * 60 * 1000; // 验证码有效期 10 分钟
const SEND_INTERVAL_MS = 60 * 1000; // 同目标重发间隔 60s
const MAX_ATTEMPTS = 5; // 校验失败锁定次数
const SEND_TIMEOUT_MS = 10 * 1000; // 通道 HTTP 调用超时

function keyOf(channel: VerifyChannel, to: string): string {
  return `${channel}:${to.toLowerCase()}`;
}

/** Logto 模式同目标重发剩余等待（毫秒；0 = 可立即发送） */
function logtoWaitMs(channel: VerifyChannel, to: string): number {
  const sentAt = logtoSentAt.get(keyOf(channel, to));
  if (!sentAt) return 0;
  const wait = sentAt + SEND_INTERVAL_MS - Date.now();
  return wait > 0 ? wait : 0;
}

/** 组装 Logto M2M 凭证（调用方已校验三项齐全；appSecret 仅用于换取 token，不落日志） */
function toLogtoCredential(logto: LogtoConfig): LogtoCredential {
  return { endpoint: logto.endpoint!, appId: logto.appId!, appSecret: logto.appSecret! };
}

/** Logto 桥接错误 → 用户可读文案（401/403 给后台配置指引） */
function logtoErrorText(err: unknown): string {
  if (err instanceof LogtoError) {
    return err.status === 401 || err.status === 403
      ? 'Logto 凭证无效（后台 → 系统配置 → Logto 对接参数不正确）'
      : err.message;
  }
  return `Logto 通道调用失败：${err instanceof Error ? err.message : '未知错误'}`;
}

/**
 * B4435 —— **验证目标必须与注册侧同一归一化口径**。
 *
 * 现场（2026-11-13：`POST /api/auth/register` ×9 全 400「验证码不正确」）：
 *   · `/api/auth/verify/send` 传的是 `req.body.to.trim()`（**保留大小写**）→ Logto 按 `X@QQ.COM` 发送；
 *   · `/api/auth/register` 里 `normalizeIdentifier()` 把邮箱 **toLowerCase** → 校验时是 `x@qq.com`；
 *   ⇒ 发送与校验是**两个不同标识**，用户无论怎么填都"验证码不正确"（Logto 按标识串存码）。
 *
 * 处置：在验证层统一归一化（邮箱 trim+小写；短信去空格/横线），send / verify / 本地码 key 全部走它。
 */
export function normalizeVerifyTarget(channel: VerifyChannel, to: string): string {
  const raw = typeof to === 'string' ? to.trim() : '';
  if (channel === 'email') return raw.toLowerCase();
  return raw.replace(/[\s-]/g, '');
}

/** 生成 6 位数字验证码（带前导零） */
function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** 进程内现存验证码数（统计/健康检查用） */
export function verifyCodeCount(): number {
  return codes.size;
}

/**
 * 生成并登记验证码（含重发间隔检查）。
 * 返回 ok:false 时带 retryAfterMs 表示需等待时长。
 */
export function issueVerifyCode(
  channel: VerifyChannel,
  to: string,
): { ok: true; code: string } | { ok: false; error: string; retryAfterMs: number } {
  const target = normalizeVerifyTarget(channel, to);
  const key = keyOf(channel, target);
  const existing = codes.get(key);
  const now = Date.now();
  if (existing) {
    const wait = existing.sentAt + SEND_INTERVAL_MS - now;
    if (wait > 0) {
      return { ok: false, error: '发送过于频繁，请稍后再试', retryAfterMs: wait };
    }
  }
  const code = newCode();
  codes.set(key, { code, expiresAt: now + CODE_TTL_MS, sentAt: now, attempts: 0 });
  return { ok: true, code };
}

/**
 * 发送验证码：issue + 调用后台配置的 HTTP 通道模板。
 * 通道未配置/调用失败 → 作废已生成验证码（可立即重试），返回错误引导后台配置。
 */
export async function sendVerifyCode(
  channel: VerifyChannel,
  to: string,
  cfg: ChannelConfig | undefined,
  logto?: LogtoConfig | undefined,
): Promise<{ ok: boolean; error?: string; retryAfterMs?: number }> {
  // Logto 模式（仅邮箱）：验证码由 Logto 服务端生成，本地只做成功节流
  if (channel === 'email' && cfg?.mode === 'logto') {
    const target = normalizeVerifyTarget(channel, to);
    const wait = logtoWaitMs(channel, target);
    if (wait > 0) return { ok: false, error: '发送过于频繁，请稍后再试', retryAfterMs: wait };
    if (!logto?.endpoint || !logto.appId || !logto.appSecret) {
      return { ok: false, error: 'Logto 对接参数未配置（后台 → 系统配置 → Logto 对接）' };
    }
    try {
      await sendEmailVerifyCode(toLogtoCredential(logto), target);
      logtoSentAt.set(keyOf(channel, target), Date.now()); // 仅记成功节流，验证码不落本地
      console.log(`[verify] email 验证码已通过 Logto 发送: ${mask(target)}`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: logtoErrorText(err) };
    }
  }
  const issued = issueVerifyCode(channel, to);
  if (!issued.ok) return issued;

  const url = cfg?.httpUrl;
  if (!url) {
    // 通道未配置：code 已生成但保留（无通道即无泄露面；返回错误引导后台配置，用户可经接口重发）
    return {
      ok: false,
      error: `${channel === 'email' ? '邮箱' : '短信'}通道未配置（后台 → 系统配置 → ${channel === 'email' ? '邮箱' : '短信'}通道 URL）`,
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(cfg?.httpHeaders ?? {}) },
        body: JSON.stringify({ to, code: issued.code, from: cfg?.from ?? '' }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`通道返回 HTTP ${res.status}`);
    } finally {
      clearTimeout(timer);
    }
    console.log(`[verify] ${channel} 验证码已发送: ${mask(to)}（TTL 10 分钟）`);
    return { ok: true };
  } catch (err) {
    codes.delete(keyOf(channel, to)); // 发送失败 → 作废，允许立即重发
    return { ok: false, error: `${channel === 'email' ? '邮箱' : '短信'}通道调用失败：${err instanceof Error ? err.message : '未知错误'}` };
  }
}

/**
 * 校验并消耗验证码（一次性）。
 * 校验失败累计 5 次 → 验证码作废（需重新获取）。
 */
export async function consumeVerifyCode(
  channel: VerifyChannel,
  to: string,
  input: string,
  cfg?: ChannelConfig | undefined,
  logto?: LogtoConfig | undefined,
): Promise<{ ok: boolean; error?: string }> {
  // Logto 模式（仅邮箱）：由 Logto 服务端校验（结果直接透传）
  if (channel === 'email' && cfg?.mode === 'logto') {
    if (!logto?.endpoint || !logto.appId || !logto.appSecret) {
      return { ok: false, error: 'Logto 对接参数未配置（后台 → 系统配置 → Logto 对接）' };
    }
    try {
      // B4435：与发送侧同一归一化（否则大小写不同 = 两个标识）
      return await verifyEmailCode(toLogtoCredential(logto), normalizeVerifyTarget(channel, to), input);
    } catch (err) {
      return { ok: false, error: logtoErrorText(err) };
    }
  }
  const target = normalizeVerifyTarget(channel, to);
  const key = keyOf(channel, target);
  const entry = codes.get(key);
  if (!entry) return { ok: false, error: '验证码不存在或已过期，请重新获取' };
  const now = Date.now();
  if (now > entry.expiresAt) {
    codes.delete(key);
    return { ok: false, error: '验证码已过期，请重新获取' };
  }
  if (entry.attempts >= MAX_ATTEMPTS) {
    codes.delete(key);
    return { ok: false, error: '验证码错误次数过多，请重新获取' };
  }
  if (input.trim() !== entry.code) {
    entry.attempts += 1;
    return { ok: false, error: '验证码不正确' };
  }
  codes.delete(key);
  return { ok: true };
}

/** 读取当前有效验证码（仅测试/排障用；生产前端不可达） */
export function peekVerifyCode(channel: VerifyChannel, to: string): string | null {
  return codes.get(keyOf(channel, to))?.code ?? null;
}

/** 发送目标脱敏（139****8000 / a***@x.com），日志不外泄完整联系方式 */
function mask(to: string): string {
  if (to.includes('@')) {
    const [name, domain] = to.split('@');
    return `${name.slice(0, 2)}***@${domain}`;
  }
  return to.length >= 7 ? `${to.slice(0, 3)}****${to.slice(-4)}` : '***';
}
