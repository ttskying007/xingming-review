/**
 * R12/R16 验证码双模式测试：
 *  - HTTP 模板模式（回归）：本地发码/消费、重发间隔、通道未配置文案；
 *  - Logto 模式（email）：走 logto_client 桥接、本地不存码、成功节流、错误文案；
 *  - 模式边界：sms 不受 mode:logto 影响、mode:http 消费不触碰 Logto。
 * 隔离：vi.mock logto_client（保留 LogtoError 类供 instanceof）；fetch 用 vi.stubGlobal 桩；
 *       各用例使用独立邮箱，避免模块级节流表/验证码表串扰。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { ChannelConfig, LogtoConfig } from '../../server/config_store.ts';
import { sendVerifyCode, consumeVerifyCode, peekVerifyCode } from '../../server/verify_codes.ts';
import { sendEmailVerifyCode, verifyEmailCode, LogtoError } from '../../server/logto_client.ts';

vi.mock('../../server/logto_client.ts', async () => {
  const actual = await vi.importActual<typeof import('../../server/logto_client.ts')>('../../server/logto_client.ts');
  return {
    ...actual, // 保留 LogtoError 类（verify_codes 的 instanceof 判定依赖它）
    sendEmailVerifyCode: vi.fn(),
    verifyEmailCode: vi.fn(),
  };
});

const HTTP_CFG: ChannelConfig = { httpUrl: 'https://httpbin.example/send', from: '测试', mode: 'http' };
const LOGTO_CFG: LogtoConfig = { endpoint: 'https://logto.example.com', appId: 'app-id', appSecret: 'app-secret' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('HTTP 模板模式（回归）', () => {
  it('send → 本地登记 6 位码；consume 一次性通过', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      const r = await sendVerifyCode('email', 'http-ok@test.com', HTTP_CFG);
      expect(r.ok).toBe(true);
      const code = peekVerifyCode('email', 'http-ok@test.com');
      expect(code).toMatch(/^\d{6}$/);
      const c = await consumeVerifyCode('email', 'http-ok@test.com', code!);
      expect(c.ok).toBe(true);
      expect(peekVerifyCode('email', 'http-ok@test.com')).toBeNull(); // 一次性
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('同目标 60s 内重发 → retryAfterMs 节流', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      expect((await sendVerifyCode('email', 'http-throttle@test.com', HTTP_CFG)).ok).toBe(true);
      const r2 = await sendVerifyCode('email', 'http-throttle@test.com', HTTP_CFG);
      expect(r2.ok).toBe(false);
      expect(r2.retryAfterMs).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('通道未配置 → 引导后台配置的错误文案', async () => {
    const r = await sendVerifyCode('email', 'http-no-url@test.com', { httpUrl: '', from: '', mode: 'http' });
    expect(r.ok).toBe(false);
    expect(r.error).toContain('未配置');
  });
});

describe('Logto 模式（email，mode: logto）', () => {
  it('send → 调 sendEmailVerifyCode；本地不存码', async () => {
    vi.mocked(sendEmailVerifyCode).mockResolvedValue(); // Promise<void>
    const r = await sendVerifyCode('email', 'send-logto@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(true);
    expect(sendEmailVerifyCode).toHaveBeenCalledWith(
      { endpoint: 'https://logto.example.com', appId: 'app-id', appSecret: 'app-secret' },
      'send-logto@test.com',
    );
    expect(peekVerifyCode('email', 'send-logto@test.com')).toBeNull(); // Logto 持有验证码，本地不存
  });

  it('send → Logto 凭证错误 → 引导后台的错误文案', async () => {
    vi.mocked(sendEmailVerifyCode).mockRejectedValue(new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', 401));
    const r = await sendVerifyCode('email', 'send-no-cred@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('Logto 凭证无效');
  });

  it('send → Logto 成功节流：60s 内不重发（只记成功时间，不记码）', async () => {
    vi.mocked(sendEmailVerifyCode).mockResolvedValue();
    expect((await sendVerifyCode('email', 'throttle-logto@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG)).ok).toBe(true);
    const r2 = await sendVerifyCode('email', 'throttle-logto@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r2.ok).toBe(false);
    expect(r2.retryAfterMs).toBeGreaterThan(0);
  });

  it('send → Logto 参数未配置 → 引导后台的错误文案', async () => {
    const r = await sendVerifyCode('email', 'no-logto-cfg@test.com', { ...HTTP_CFG, mode: 'logto' }); // 缺第 4 参
    expect(r.ok).toBe(false);
    expect(r.error).toContain('未配置');
  });

  it('consume → 调 verifyEmailCode 透传结果', async () => {
    vi.mocked(verifyEmailCode).mockResolvedValue({ ok: true });
    const r = await consumeVerifyCode('email', 'consume-logto@test.com', '123456', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(true);
    expect(verifyEmailCode).toHaveBeenCalledWith(
      { endpoint: 'https://logto.example.com', appId: 'app-id', appSecret: 'app-secret' },
      'consume-logto@test.com',
      '123456',
    );
  });

  it('consume → Logto 校验失败 → 返回错误而非抛异常', async () => {
    vi.mocked(verifyEmailCode).mockResolvedValue({ ok: false, error: '验证码不正确' });
    const r = await consumeVerifyCode('email', 'consume-bad@test.com', '000000', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(false);
    expect(r.error).toBe('验证码不正确');
  });

  it('consume → Logto 凭证错误 → 不 throw，返回引导文案', async () => {
    vi.mocked(verifyEmailCode).mockRejectedValue(new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', 401));
    const r = await consumeVerifyCode('email', 'consume-no-cred@test.com', '123456', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('Logto 凭证无效');
  });
});

describe('通道/模式边界', () => {
  it('sms 通道 mode:logto → 忽略，仍走 HTTP 模板', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      const r = await sendVerifyCode('sms', '13900139000', { httpUrl: 'https://sms.example/send', from: '测试', mode: 'logto' }, LOGTO_CFG);
      expect(r.ok).toBe(true);
      expect(sendEmailVerifyCode).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('consume mode:http → 走本地表，不触碰 Logto', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      await sendVerifyCode('email', 'http-consume@test.com', HTTP_CFG);
      const code = peekVerifyCode('email', 'http-consume@test.com')!;
      vi.mocked(verifyEmailCode).mockClear();
      const r = await consumeVerifyCode('email', 'http-consume@test.com', code);
      expect(r.ok).toBe(true);
      expect(verifyEmailCode).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
