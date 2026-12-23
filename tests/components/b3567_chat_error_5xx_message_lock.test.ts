import { describe, it, expect } from 'vitest';
import { mapChatErrorMessage } from '../../src/components/panels/aiChatError';

/**
 * B3567 — 5xx 必须**优先展示服务端文案**（否则 B3566 的服务端改进在界面上被吞掉）
 *
 * 由来：B3566 让服务端按分类给出可诊断文案（如「AI 上游暂不可用（网络/端点故障），请稍后重试。」），
 * 但客户端 `mapChatErrorMessage` 对**任意 status** 都先走 `statusText || 请求失败 (status)`
 * → 用户只看到「请求失败 (502)」，那句有信息量的话被丢了 = 改了服务端等于白改。
 *
 * 口径：
 *  ① 5xx 且 message 是"真文案" → 用它；
 *  ② 5xx 但 message 是代理/网关的裸状态短语（Bad Gateway / 502 等）或占位语 → 仍走 statusText/兜底；
 *  ③ 既有 413/401/403/404/429 行为不变。
 */
describe('B3567 5xx 文案优先级', () => {
  it('锁1：5xx + 服务端真文案 → 展示服务端文案', () => {
    expect(mapChatErrorMessage({ status: 502, message: 'AI 上游暂不可用（网络/端点故障），请稍后重试。' }))
      .toBe('AI 上游暂不可用（网络/端点故障），请稍后重试。');
    expect(mapChatErrorMessage({ status: 503, message: 'AI 服务额度不足（上游 402/配额），请联系管理员充值或切换端点。' }))
      .toContain('额度不足');
    expect(mapChatErrorMessage({ status: 504, message: '请求超时，请稍后重试。' })).toBe('请求超时，请稍后重试。');
    expect(mapChatErrorMessage({ status: 500, message: '服务内部错误（已记录），请稍后重试或联系管理员。' }))
      .toContain('服务内部错误');
  });

  it('锁2：5xx 但 message 是代理裸短语/占位 → 不误当服务端文案', () => {
    expect(mapChatErrorMessage({ status: 502, message: 'Bad Gateway' })).toBe('请求失败 (502)');
    expect(mapChatErrorMessage({ status: 500, message: 'Internal Server Error' })).toBe('请求失败 (500)');
    expect(mapChatErrorMessage({ status: 502, message: '请求失败，请检查网络连接后重试' })).toBe('请求失败 (502)');
    expect(mapChatErrorMessage({ status: 503 })).toBe('请求失败 (503)');
    // 有 statusText 时仍用它
    expect(mapChatErrorMessage({ status: 502, message: 'Bad Gateway', statusText: '网关错误' })).toBe('网关错误');
  });

  it('锁3：既有映射不受影响（413/401/403/404/429）', () => {
    expect(mapChatErrorMessage({ status: 413 })).toContain('对话内容过长');
    expect(mapChatErrorMessage({ status: 401 })).toBe('API Key 无效，请检查配置');
    expect(mapChatErrorMessage({ status: 404 })).toBe('AI 服务模型不可用，请稍后再试');
    expect(mapChatErrorMessage({ status: 429, message: 'AI 对话请求过于频繁（30 次/分钟），请稍后再试' })).toContain('过于频繁');
    // 无 status 的网络层错误仍走 message
    expect(mapChatErrorMessage({ message: 'Failed to fetch' })).toBe('Failed to fetch');
  });
});
