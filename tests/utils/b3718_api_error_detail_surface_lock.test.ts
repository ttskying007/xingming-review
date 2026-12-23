/**
 * B3718 锁：**服务端给的具体原因要在客户端显示出来**（别丢 `detail` / `missingFields`）
 *
 * 由来：B3711/B3712/B3713 让 400 回包带上
 *   `detail:"2024 年 2 月只有 29 天，收到 30 日"` / `missingFields:["year","month","day","hour"]`，
 * 但 `parseApiError` 只读 `data.error` → 用户看到的仍是通用文案，**具体原因全被丢掉**。
 */
import { describe, it, expect } from 'vitest';
import { describeApiError } from '../../src/services/analysis_gateway.ts';

describe('B3718 API 错误详情透出', () => {
  it('锁1：400 带 detail → 文案里能看到具体原因', () => {
    const msg = describeApiError(400, {
      error: '出生时间不合法，请检查后重试（期望格式 YYYY-MM-DD HH:mm）',
      kind: 'bad_request',
      detail: '2024 年 2 月只有 29 天，收到 30 日',
    }, '八字分析请求失败');
    expect(msg).toContain('出生时间不合法');
    expect(msg).toContain('2024 年 2 月只有 29 天');
  });

  it('锁2：400 带 missingFields → 文案里列出缺哪些字段', () => {
    const msg = describeApiError(400, {
      error: '缺少或非法的入参：year, month, day, hour（需数字：year/month/day/hour）',
      missingFields: ['year', 'month', 'day', 'hour'],
    }, '奇门分析请求失败');
    expect(msg).toContain('year');
    expect(msg).toContain('缺少字段');
  });

  it('锁3：网关类状态码仍是"稍后重试"的引导（不当成用户参数问题）', () => {
    const msg = describeApiError(502, { error: '' }, '阴宅分析请求失败');
    expect(msg).toContain('重启');
    expect(msg).toContain('30 秒');
    expect(msg).not.toContain('缺少字段');
  });

  it('锁4：401/403 仍走授权映射（不把服务端文案原样丢给用户）', () => {
    expect(describeApiError(401, { error: 'Invalid token' }, 'x')).toContain('请前往「账户」页');
    // 403 有服务端文案时以服务端为准（它通常写明缺哪个模块）
    expect(describeApiError(403, { error: '未持有 fs_yin 模块授权' }, 'x')).toContain('fs_yin');
    expect(describeApiError(403, { error: '' }, 'x')).toContain('兑换激活');
    expect(describeApiError(403, { error: 'nope', quotaExhausted: true }, 'x')).toContain('次数已用完');
  });

  it('锁5：detail 截断 200 字（防异常长文本撑爆 UI）', () => {
    const long = 'x'.repeat(1000);
    const msg = describeApiError(400, { error: 'e', detail: long }, 'f');
    expect(msg.length).toBeLessThan(400);
    expect(msg).toContain('x'.repeat(200));
    expect(msg).not.toContain('x'.repeat(201));
  });
});

/**
 * B3719：500 的 `traceId` 要显示给用户（报障时能对上日志 `[traceId] …`）
 */
describe('B3719 错误码透出', () => {
  it('锁6：500 + traceId → 文案带"错误码 xxx（报障时请提供）"', () => {
    const msg = describeApiError(500, {
      error: '阴宅分析失败：服务暂时异常（已记录）', kind: 'internal', retryable: true, traceId: 'Egdxr01',
    }, '阴宅分析请求失败');
    expect(msg).toContain('Egdxr01');
    expect(msg).toContain('报障时请提供');
  });

  it('锁7：非法 traceId 不显示（防注入/乱码）；没有 traceId 时文案不变', () => {
    const dirty = describeApiError(500, { error: 'x', traceId: '<script>alert(1)</script>' }, 'f');
    expect(dirty).not.toContain('<script>');
    expect(dirty).not.toContain('错误码');
    const plain = describeApiError(500, { error: 'x' }, 'f');
    expect(plain).toBe('x');
  });

  it('锁8：服务端 500 回包确实带 traceId（与 B3717 同口径）', async () => {
    const { internalError } = await import('../../server/api_error.ts');
    const captured: { body?: { traceId?: string; error?: string } } = {};
    const res = { status() { return res; }, json(b: never) { captured.body = b; return res; } } as never;
    internalError(res, '阴宅分析', new Error('boom'));
    expect(captured.body?.traceId).toMatch(/^E[0-9a-z]+$/);
    expect(captured.body?.error).not.toContain('boom');
  });
});
