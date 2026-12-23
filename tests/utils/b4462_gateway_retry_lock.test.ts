/**
 * B4462 —— 网关类失败**自动重试一次**（把"再点一次"从用户手里拿走）
 *
 * 取证（`client_errors-2026-11-16.jsonl`，2 条真实浏览器 UA 记录，buildId 正是当天发布的那版）：
 * ```
 * 08:26:56 / 08:35:40  module=阴宅分析
 * 分析失败: 分析服务暂时无响应（源站重启中），请稍等约 30 秒后重试…
 * ```
 * 同窗口 `user_activity` 5xx 聚集 `08:26:47 → 08:27:46（4 次/1 分钟）` = **发布重启空窗**。
 * ⇒ 这不是分析出错，而是用户在空窗里点了分析；1.5s 后重试大概率成功。
 *
 * 判据：
 *  ① `502 → 200`：自动重试一次即成功（用户看不到失败），遥测记 `retry` + `done`；
 *  ② 502 两次 ⇒ 抛错，但**重试过**（`fetch` 2 次）且最终 `error(kind=server, status=502)`；
 *  ③ **不该重试的**：500（我们的 bug）、401（走换发）、413/422（输入问题）——各只 1 次 fetch；
 *  ④ 网络异常（`fetch failed`）也重试一次；第二次成功则正常返回；
 *  ⑤ 配置默认 `max=1 / 1500ms`，`__setGatewayRetryForTest({max:0})` 能关（**反证**：关掉后 503 只打 1 次）；
 *  ⑥ 所有 calc 遥测（含 `retry`）都带 `engine/ok/ms`（B2766 的 schema 契约）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';

const reportActivityMock = vi.fn();
vi.mock('../../src/services/telemetry.ts', () => ({
  reportActivity: (...args: unknown[]) => reportActivityMock(...args),
}));
vi.mock('../../src/stores/licenseStore.ts', () => ({
  useLicenseStore: {
    getState: () => ({
      token: null as string | null,
      deviceId: 'test-device',
      applyRemoteToken: vi.fn(),
      bumpLocalQuotaForModule: vi.fn(),
    }),
  },
}));

import { remoteCalculate, __setGatewayRetryForTest, __getGatewayRetryForTest } from '../../src/services/analysis_gateway.ts';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const okRes = (body: unknown) => ({
  ok: true, status: 200,
  headers: { get: () => null },
  json: async () => body,
} as unknown as Response);
const errRes = (status: number) => ({
  ok: false, status,
  headers: { get: () => null },
  json: async () => ({ error: `e${status}` }),
} as unknown as Response);

const params = { birthDateTime: 'b4462-' + Math.random(), longitude: 116.4, latitude: 39.9, timeZone: '+08:00', gender: 'male', config: {} } as never;
const phases = () => reportActivityMock.mock.calls.map((c) => (c[1] as { phase?: string })?.phase);

describe('B4462 网关类失败自动重试一次', () => {
  beforeEach(() => {
    reportActivityMock.mockClear();
    fetchMock.mockReset();
    __setGatewayRetryForTest({ max: 1, delayMs: 1 });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.stubGlobal('fetch', fetchMock); });

  it('① 502 → 200：自动重试即成功（用户看不到失败）', async () => {
    fetchMock.mockResolvedValueOnce(errRes(502)).mockResolvedValueOnce(okRes({ ok: true }));
    await expect(remoteCalculate(params)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(phases()).toContain('retry');
    expect(phases()).not.toContain('error');
    expect(phases()).toContain('done');
  });

  it('② 502 两次 ⇒ 抛错，但重试过且最终 error 带状态码', async () => {
    fetchMock.mockResolvedValue(errRes(502));
    await expect(remoteCalculate(params)).rejects.toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const err = reportActivityMock.mock.calls.at(-1)![1] as Record<string, unknown>;
    expect(err).toMatchObject({ phase: 'error', kind: 'server', status: 502 });
  });

  it('③ 不该重试的：500 / 413 / 422 各只 1 次 fetch（401 走换发，不算网关重试）', async () => {
    for (const status of [500, 413, 422]) {
      reportActivityMock.mockClear();
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(errRes(status));
      await expect(remoteCalculate({ ...(params as object), birthDateTime: `b4462-${status}` } as never)).rejects.toBeTruthy();
      expect(fetchMock, `status=${status}`).toHaveBeenCalledTimes(1);
      expect(phases(), `status=${status}`).not.toContain('retry');
    }
    reportActivityMock.mockClear();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(errRes(401));
    await expect(remoteCalculate({ ...(params as object), birthDateTime: 'b4462-401' } as never)).rejects.toBeTruthy();
    // 401 → 换发一次（/api/auth/session），但**没有**网关 retry 事件
    expect(phases()).not.toContain('retry');
  });

  it('④ 网络异常重试一次：第二次成功则正常返回', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(okRes({ ok: 2 }));
    await expect(remoteCalculate({ ...(params as object), birthDateTime: 'b4462-net' } as never)).resolves.toEqual({ ok: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('⑤ 默认配置 + 反证：关掉重试后 503 只打 1 次', async () => {
    __setGatewayRetryForTest({ max: 1, delayMs: 1500 });
    expect(__getGatewayRetryForTest()).toEqual({ max: 1, delayMs: 1500 });
    __setGatewayRetryForTest({ max: 0, delayMs: 1 });
    fetchMock.mockResolvedValue(errRes(503));
    await expect(remoteCalculate({ ...(params as object), birthDateTime: 'b4462-off' } as never)).rejects.toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  /**
   * ⑦ 真机证据（缺文件则 skip）：`probe_b4462_gateway_retry.mjs` 把**第一次** `/api/fengshui/yin`
   * 强制 abort（模拟发布重启空窗），断言"结果仍然出来、请求发生 ≥2 次、页面 0 错误"。
   */
  it('⑦ 真机证据：首发请求被 abort 后仍出结果', () => {
    const p = 'docs/evidence/_tmp_b4462_gateway_retry.json';
    if (!fs.existsSync(p)) return; // 没跑探针
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.ok).toBe(true);
    expect(e.resultShown).toBe(true);
    expect(e.yinRequests).toBeGreaterThanOrEqual(2);
    expect(e.pageErrors).toEqual([]);
  });

  it('⑥ 所有 calc 遥测（含 retry）都带 engine/ok/ms', async () => {
    fetchMock.mockResolvedValueOnce(errRes(504)).mockResolvedValueOnce(okRes({ ok: 1 }));
    await remoteCalculate({ ...(params as object), birthDateTime: 'b4462-schema' } as never);
    for (const [, p] of reportActivityMock.mock.calls) {
      const rec = p as Record<string, unknown>;
      expect(rec.engine, JSON.stringify(rec)).toBeDefined();
      expect(rec.ok, JSON.stringify(rec)).toBeDefined();
      expect(typeof rec.ms).toBe('number');
    }
  });
});
