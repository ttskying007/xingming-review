/**
 * B3695 锁：**上游不可用不是我们的 500**，请求体不完整也不是
 *
 * 由来（10-23 真实用户日志，B3688 改口径后可见）：
 *   LLM Interpretation Error: LLMError: LLM API 请求失败：HTTP 402（Daily check-in required to use free models）
 *   LLM Interpretation Error: TypeError: Cannot read properties of undefined (reading 'reason')
 *   Diagnosis Error:          TypeError: Cannot read properties of undefined (reading 'birthDateTime')
 * 三条全回 500，但性质完全不同：①上游账号问题 ②我们拼 prompt 崩了 ③缺字段。
 * 全回 500 的后果：用户只看到"服务器错误"，我们也分不清"该修代码"还是"该去签到"。
 */
import { describe, it, expect } from 'vitest';
import { classifyLlmFailure, missingReportFields } from '../../server/ai_failure.ts';
import { buildDiagnosisPrompt } from '../../src/engine/ai_verification/ai_verification_prompt.ts';

class LLMError extends Error {
  status?: number;
  constructor(msg: string, status?: number) { super(msg); this.status = status; }
}

describe('B3695 AI 端点失败语义', () => {
  it('锁1：上游 402/401/403 → **503 且 retryable:false**（账号侧问题，重试无用）', () => {
    for (const st of [402, 401, 403]) {
      const r = classifyLlmFailure(new LLMError(`LLM API 请求失败：HTTP ${st}`, st), 'AI 解盘');
      expect(r.status).toBe(503);
      expect(r.body.retryable).toBe(false);
      expect(r.body.upstreamStatus).toBe(st);
      expect(r.body.kind).toBe('upstream_account');
      expect(r.body.error).toContain('AI 解盘');
      expect(r.body.error).not.toContain('服务器错误');
    }
  });

  it('锁2：上游 429 → 503 + retryable:true + retryAfterSec', () => {
    const r = classifyLlmFailure(new LLMError('HTTP 429', 429), '验证分析');
    expect(r.status).toBe(503);
    expect(r.body.retryable).toBe(true);
    expect(r.body.retryAfterSec).toBeGreaterThan(0);
    expect(r.body.kind).toBe('upstream_rate_limit');
  });

  it('锁3：上游 5xx / 网络失败 → 502 且可重试', () => {
    expect(classifyLlmFailure(new LLMError('HTTP 500', 500), '诊断分析').status).toBe(502);
    const net = classifyLlmFailure(new Error('fetch failed'), '诊断分析');
    expect(net.status).toBe(502);
    expect(net.body.retryable).toBe(true);
    expect(net.body.kind).toBe('upstream_unavailable');
  });

  it('锁4：我们自己的 TypeError（无 status）→ 仍是 **500**（这才是 bug，不许被"美化"成上游问题）', () => {
    const r = classifyLlmFailure(new TypeError("Cannot read properties of undefined (reading 'reason')"), 'AI 解盘');
    expect(r.status).toBe(500);
    expect(r.body.kind).toBe('internal');
    expect(r.body.error).toContain('reason');
  });

  it('锁5：missingReportFields 说清缺什么（inputData/stability/meta），不泄露内容', () => {
    expect(missingReportFields({ inputData: {}, stability: {}, meta: {}, astrometricData: {} })).toEqual([]);
    expect(missingReportFields({})).toEqual(['inputData', 'stability', 'meta', 'astrometricData']);
    expect(missingReportFields(null)).toEqual(['report']);
    expect(missingReportFields(undefined)).toEqual(['report']);
  });

  it('锁6：缺 inputData 的报告**不再抛**（10-23 那条 TypeError 的行为锁）', () => {
    const bare = { inputData: undefined, astrometricData: {}, baziChart: {}, stability: {} } as any;
    const prompt = buildDiagnosisPrompt(bare, []);
    expect(prompt).toContain('未提供');
    expect(prompt).toContain('inputData');
  });
});
