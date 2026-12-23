/**
 * B419 日志驱动（P3 补盲区）：analysis_gateway 批算请求失败路径 telemetry 上报锁
 *
 * 背景：B417 日志分析发现 calc 事件 378 次全部成功上报、零错误上报——前端批算
 * 失败被吞，日志侧无感知，无法驱动批算链路迭代。本批在 postJson 三类失败路径
 * （network/auth/server）补 reportActivity('calc', { phase:'error', ... }) 上报。
 *
 * 本测试用 vi.mock 隔离 telemetry 与 licenseStore，断言上报调用与 payload 形状。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const reportActivityMock = vi.fn();

vi.mock('../../src/services/telemetry.ts', () => ({
  reportActivity: (...args: unknown[]) => reportActivityMock(...args),
}));

const applyRemoteToken = vi.fn();
const bumpLocalQuotaForModule = vi.fn();

vi.mock('../../src/stores/licenseStore.ts', () => ({
  useLicenseStore: {
    getState: () => ({
      token: null as string | null,
      deviceId: 'test-device',
      applyRemoteToken,
      bumpLocalQuotaForModule,
    }),
  },
}));

import { remoteCalculate, __setGatewayRetryForTest } from '../../src/services/analysis_gateway.ts';

// ── B3247 P2-413 客户端体积守卫锁 ──
describe('B3247 postJson payload 体积守卫', () => {
  it('body >9.5MB 时本地报错且不发起 fetch', async () => {
    reportActivityMock.mockClear();
    fetchMock.mockClear();
    const huge = { ...baseParams, extra: 'x'.repeat(10 * 1024 * 1024) };
    await expect(remoteCalculate(huge as never)).rejects.toThrow(/体积超出服务端限制/);
    expect(fetchMock).not.toHaveBeenCalled();
    const calls = reportActivityMock.mock.calls.filter(c => c[1]?.kind === 'payload');
    expect(calls.length).toBe(1);
    expect(calls[0][1].bytes).toBeGreaterThan(9.5 * 1024 * 1024);
  });
});

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

function okRes(body: unknown, headers: Record<string, string> = {}): Response {
  return {
    ok: true,
    status: 200,
    headers: { get: (k: string) => headers[k] ?? null },
    json: async () => body,
  } as unknown as Response;
}

function errRes(status: number, body: unknown): Response {
  return {
    ok: false,
    status,
    headers: { get: () => null },
    json: async () => body,
  } as unknown as Response;
}

const baseParams = {
  birthDateTime: '1990-06-15T12:00:00',
  longitude: 116.4,
  latitude: 39.9,
  timeZone: '+08:00',
  gender: 'male',
  maritalStatus: 'single',
  config: {} as never,
};

describe('B419 批算失败 telemetry 上报', () => {
  beforeEach(() => {
    reportActivityMock.mockClear();
    fetchMock.mockReset();
    applyRemoteToken.mockClear();
    bumpLocalQuotaForModule.mockClear();
    /**
     * B4462 迁移：网关类失败（502/网络）现在会**自动重试一次**（b4462），
     * 本节两条用例的判据从"恰好 1 次上报"改为"重试事件 + 最终 error 事件"（能力不变：错误仍被如实上报）。
     * 延迟压到 1ms，避免测试真的等 1.5s。
     */
    __setGatewayRetryForTest({ max: 1, delayMs: 1 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('网络异常 → 重试一次后仍失败 ⇒ 上报 retry + error(kind=network)', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(remoteCalculate(baseParams)).rejects.toThrow('网络异常');
    expect(fetchMock).toHaveBeenCalledTimes(2); // B4462：一次自动重试
    const phases = reportActivityMock.mock.calls.map((c) => (c[1] as { phase?: string })?.phase);
    expect(phases).toEqual(['retry', 'error']);
    const payload = reportActivityMock.mock.calls[1][1] as Record<string, unknown>;
    expect(payload).toMatchObject({ phase: 'error', endpoint: '/api/calculate', kind: 'network' });
    expect(payload.status).toBeUndefined();
  });

  it('服务端 502 → 重试一次后仍失败 ⇒ 上报 retry + error(kind=server,status=502)', async () => {
    fetchMock.mockResolvedValue(errRes(502, { error: 'upstream down' }));
    await expect(remoteCalculate(baseParams)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryEvent = reportActivityMock.mock.calls[0][1] as Record<string, unknown>;
    expect(retryEvent).toMatchObject({ phase: 'retry', kind: 'gateway', status: 502 });
    const errEvent = reportActivityMock.mock.calls[1][1] as Record<string, unknown>;
    expect(errEvent).toMatchObject({ phase: 'error', endpoint: '/api/calculate', kind: 'server', status: 502 });
  });

  it('401 换发后仍 401 → 上报 kind=auth（含 session 换发请求）', async () => {
    fetchMock
      .mockResolvedValueOnce(errRes(401, { error: 'token expired' })) // 原请求
      .mockResolvedValueOnce(okRes({ token: 'new-token' })) // /api/auth/session 换发
      .mockResolvedValueOnce(errRes(401, { error: 'still expired' })); // 重试仍 401
    await expect(remoteCalculate(baseParams)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(reportActivityMock).toHaveBeenCalledTimes(1);
    const [type, payload] = reportActivityMock.mock.calls[0];
    expect(type).toBe('calc');
    expect(payload).toMatchObject({ phase: 'error', endpoint: '/api/calculate', kind: 'auth', status: 401 });
  });

  it('成功路径上报 calc(phase=done)（B996）且无 error', async () => {
    fetchMock.mockResolvedValue(okRes({ ok: true }));
    await expect(remoteCalculate(baseParams)).resolves.toMatchObject({ ok: true });
    expect(reportActivityMock).toHaveBeenCalledTimes(1);
    const [type, payload] = reportActivityMock.mock.calls[0];
    expect(type).toBe('calc');
    expect(payload).toMatchObject({ phase: 'done', endpoint: '/api/calculate', status: 200 });
    expect(typeof (payload as { ms?: number }).ms, '应带耗时').toBe('number');
    expect((payload as { ms: number }).ms).toBeGreaterThanOrEqual(0);
  });

  it('401 换发成功并重试成功 → 无 error 上报（可有 done）', async () => {
    fetchMock
      .mockResolvedValueOnce(errRes(401, { error: 'token expired' }))
      .mockResolvedValueOnce(okRes({ token: 'new-token' }))
      .mockResolvedValueOnce(okRes({ ok: true }, { 'X-License-Token': 't2' }));
    await expect(remoteCalculate(baseParams)).resolves.toMatchObject({ ok: true });
    const phases = reportActivityMock.mock.calls.map((c) => (c[1] as { phase?: string })?.phase);
    expect(phases).not.toContain('error'); // 换发成功后重试走独立路径，不产生 error（也无需 done）
  });
});
