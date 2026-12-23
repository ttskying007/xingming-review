/**
 * R16 Logto 桥接单测 — token 获取/缓存/过期刷新 + 发送/校验 API 错误映射
 * 隔离：vi.stubGlobal('fetch') mock，无真实网络。
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  LogtoError, logtoBaseUrl, sendEmailVerifyCode, verifyEmailCode,
  type LogtoCredential,
} from '../../server/logto_client';

/** 每用例独立 endpoint，防 token 缓存跨用例串扰 */
function CRED(i: number): LogtoCredential {
  return { endpoint: `https://logto-${i}.example.com`, appId: 'app-1', appSecret: 'sec-1' };
}

/** fetch mock：/oidc/token → 200 + 动态令牌；其余按 apiStatus/body */
function stubApi(apiStatus = 204, apiBody?: unknown) {
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.includes('/oidc/token')) {
      return new Response(JSON.stringify({ access_token: `tok-${Date.now()}`, expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (typeof apiBody !== 'undefined') {
      return new Response(JSON.stringify(apiBody), { status: apiStatus, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(null, { status: apiStatus });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('logtoBaseUrl', () => {
  it('去尾部斜杠', () => {
    expect(logtoBaseUrl('https://x.logto.app/')).toBe('https://x.logto.app');
    expect(logtoBaseUrl('https://x.logto.app///')).toBe('https://x.logto.app');
    expect(logtoBaseUrl('https://x.logto.app')).toBe('https://x.logto.app');
  });
});

describe('token 获取与缓存', () => {
  it('连续两次发送只取一次 token（缓存复用）；请求参数完整', async () => {
    const fetchMock = stubApi(204);
    await sendEmailVerifyCode(CRED(1), 'a@b.com');
    await sendEmailVerifyCode(CRED(1), 'a@b.com');
    const calls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/oidc/token'));
    expect(calls).toHaveLength(1);
    const body = calls[0][1]?.body as URLSearchParams;
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('resource')).toBe('https://logto-1.example.com/api');
    expect(body.get('scope')).toBe('all');
    expect(body.get('client_id')).toBe('app-1');
    expect(body.get('client_secret')).toBe('sec-1');
  });

  it('expires_in=60 → 每次发送重新取 token（提前 60s 刷新语义）', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('/oidc/token')) {
        return new Response(JSON.stringify({ access_token: 'tok-x', expires_in: 60 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal('fetch', fetchMock);
    await sendEmailVerifyCode(CRED(2), 'a@b.com');
    await sendEmailVerifyCode(CRED(2), 'a@b.com');
    expect(fetchMock.mock.calls.filter(c => String(c[0]).includes('/oidc/token'))).toHaveLength(2);
  });

  it('token 端点 401 → 拒绝「凭证无效」且 LogtoError.status=401', async () => {
    stubApi(401);
    try {
      await sendEmailVerifyCode(CRED(3), 'a@b.com');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(LogtoError);
      expect((err as LogtoError).message).toContain('凭证无效');
      expect((err as LogtoError).status).toBe(401);
    }
  });
});

describe('sendEmailVerifyCode', () => {
  it('发送成功：Bearer 头 + body {email} + 正确 URL', async () => {
    const fetchMock = stubApi(204);
    await sendEmailVerifyCode(CRED(4), 'a@b.com');
    const call = fetchMock.mock.calls.find(c => String(c[0]).includes('/api/verification-codes'))!;
    const init = call[1] as RequestInit;
    expect(String(call[0])).toBe('https://logto-4.example.com/api/verification-codes');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBeDefined();
    expect(headers.Authorization.startsWith('Bearer ')).toBe(true);
    expect(JSON.parse(String(init.body))).toEqual({ email: 'a@b.com' });
  });

  it('429 → 拒绝「发送过于频繁」；501 → 拒绝「邮件服务未启用」；401 → 拒绝「凭证无效」', async () => {
    for (const [status, frag] of [[429, '发送过于频繁'], [501, '邮件服务未启用'], [401, '凭证无效']] as const) {
      stubApi(status);
      try {
        await sendEmailVerifyCode(CRED(5), 'a@b.com');
        expect.unreachable();
      } catch (err) {
        expect(err).toBeInstanceOf(LogtoError);
        expect((err as LogtoError).message).toContain(frag);
      }
    }
  });
});

describe('verifyEmailCode', () => {
  it('204 → {ok:true}', async () => {
    stubApi(204);
    await expect(verifyEmailCode(CRED(6), 'a@b.com', '123456')).resolves.toEqual({ ok: true });
  });

  it('400 → {ok:false, error:验证码不正确}', async () => {
    stubApi(400);
    await expect(verifyEmailCode(CRED(6), 'a@b.com', '000000')).resolves.toEqual({ ok: false, error: '验证码不正确' });
  });

  it('500 → 拒绝「校验失败（HTTP 500）」', async () => {
    stubApi(500);
    try {
      await verifyEmailCode(CRED(6), 'a@b.com', '123456');
      expect.unreachable();
    } catch (err) {
      expect((err as LogtoError).message).toContain('校验失败');
    }
  });
});
