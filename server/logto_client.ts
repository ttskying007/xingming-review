/**
 * R16 Logto 邮箱验证码桥接 — 机器对机器（M2M）凭证调用 Logto Management API
 *
 *  - POST /api/verification-codes         发送验证码邮件（Logto 服务端生成，本地不落盘）
 *  - POST /api/verification-codes/verify  校验验证码（Logto 服务端比对，一次性消费）
 *  - token 缓存：内存 Map（key=`${base}:${appId}`），提前 60s 刷新（防临界失效）
 *
 * 凭证来源：config.json 的 logto 区（endpoint/appId/appSecret，后台不回显）。
 */

export interface LogtoCredential {
  endpoint: string;
  appId: string;
  appSecret: string;
}

export class LogtoError extends Error {
  /** 关联 HTTP 状态码（网络/超时类错误无 status） */
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'LogtoError';
    this.status = status;
  }
}

/** 去尾部斜杠（endpoint 常被粘贴为 https://x.logto.app/） */
export function logtoBaseUrl(endpoint: string): string {
  return endpoint.replace(/\/+$/, '');
}

/** fetch 带超时（默认 10s；AbortController 中止） */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new LogtoError('无法连接 Logto（超时，检查 endpoint 与网络）');
    }
    throw new LogtoError('无法连接 Logto（检查 endpoint 与网络）');
  } finally {
    clearTimeout(timer);
  }
}

interface TokenEntry {
  token: string;
  expiresAt: number;
}

/** 进程级 token 缓存（key = `${base}:${appId}`；提前 60s 过期刷新） */
const tokenCache = new Map<string, TokenEntry>();

async function getManagementToken(cred: LogtoCredential): Promise<string> {
  const base = logtoBaseUrl(cred.endpoint);
  const key = `${base}:${cred.appId}`;
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.token;

  const res = await fetchWithTimeout(`${base}/oidc/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      resource: `${base}/api`,
      scope: 'all',
      client_id: cred.appId,
      client_secret: cred.appSecret,
    }),
  });
  if (res.status === 401 || res.status === 403) {
    throw new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', res.status);
  }
  if (!res.ok) throw new LogtoError(`Logto 获取令牌失败（HTTP ${res.status}）`, res.status);
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new LogtoError('Logto 令牌响应缺少 access_token');
  // 提前 60s 刷新：实际有效期 = expires_in - 60s（expires_in 下限 60s 防除零/负值）
  const ttlMs = (Math.max(body.expires_in ?? 3600, 60) - 60) * 1000;
  tokenCache.set(key, { token: body.access_token, expiresAt: Date.now() + ttlMs });
  return body.access_token;
}

/** 发送邮箱验证码（Logto 服务端生成；本地不落盘，无泄露面） */
export async function sendEmailVerifyCode(cred: LogtoCredential, email: string): Promise<void> {
  const token = await getManagementToken(cred);
  const res = await fetchWithTimeout(`${logtoBaseUrl(cred.endpoint)}/api/verification-codes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email }),
  });
  if (res.status === 204) return;
  if (res.status === 429) throw new LogtoError('发送过于频繁，请稍后再试', 429);
  if (res.status === 501) throw new LogtoError('Logto 内置邮件服务未启用（Logto 控制台 → 邮件连接器）', 501);
  if (res.status === 401 || res.status === 403) {
    throw new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', res.status);
  }
  throw new LogtoError(`Logto 验证码发送失败（HTTP ${res.status}）`, res.status);
}

/** 校验邮箱验证码（一次性由 Logto 服务端消费） */
export async function verifyEmailCode(
  cred: LogtoCredential,
  email: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = await getManagementToken(cred);
  const res = await fetchWithTimeout(`${logtoBaseUrl(cred.endpoint)}/api/verification-codes/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email, verificationCode: code }),
  });
  if (res.status === 204) return { ok: true };
  if (res.status === 400) return { ok: false, error: '验证码不正确' };
  if (res.status === 401 || res.status === 403) {
    throw new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', res.status);
  }
  throw new LogtoError(`Logto 验证码校验失败（HTTP ${res.status}）`, res.status);
}
