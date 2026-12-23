/**
 * B3610 锁：网关/边缘层错误必须给"可执行的下一步"，不能把状态码原样丢给用户
 *
 * 由来（真实用户前端上报，非我自己的探针）：
 *   `client_errors-2026-10-20.jsonl` / `client_errors-2026-10-22.jsonl` 各有一条
 *   `阴宅分析失败(520)` —— 520 是 Cloudflare「源站无响应」，实际都是**我在发布/重启的那 1–2 分钟**。
 *   用户看到的却是一句带状态码的失败，既不知道"等一会儿就好"，也不知道该不该重试。
 *
 * 同时锁住**不能过度泛化**：400/404/422 这类业务错误必须原样透出服务端文案，
 * 不能被"服务正在重启"覆盖（否则用户按提示白等 30 秒，问题其实在自己输入上）。
 */
import { describe, it, expect } from 'vitest';
import { gatewayMessage } from '../../src/services/analysis_gateway.ts';

describe('B3610 网关错误文案', () => {
  it('锁1：520/521/522/523/524/502/503/504 都给"稍后重试"的指引，且不含裸状态码括号', () => {
    for (const st of [502, 503, 504, 520, 521, 522, 523, 524]) {
      const msg = gatewayMessage(st, '', '阴宅分析失败');
      expect(msg).toContain('请稍等约 30 秒后重试');
      expect(msg).not.toBe(`阴宅分析失败(${st})`);
      expect(msg).not.toContain(`(${st})`);
    }
  });

  it('锁2：服务端给了具体原因时要带上（用户/我们双方都能对得上日志）', () => {
    const msg = gatewayMessage(502, 'LLM 未配置', '命盘分析失败');
    expect(msg).toContain('LLM 未配置');
    expect(msg).toContain('重试');
  });

  it('锁3：反证——业务错误（400/404/422/500）不得被"服务重启"文案覆盖', () => {
    expect(gatewayMessage(400, '出生时间格式非法', '命盘分析失败')).toBe('出生时间格式非法');
    expect(gatewayMessage(404, '', '命盘分析失败')).toBe('命盘分析失败(404)');
    expect(gatewayMessage(422, '参数不合法', '阳宅分析失败')).toBe('参数不合法');
    // 500 是"源站内部错误"，既不是网关也不是参数问题：保留旧行为（服务端文案优先）
    expect(gatewayMessage(500, '引擎异常', '命盘分析失败')).toBe('引擎异常');
  });

  it('锁4：网络层不可达的提示也要说明"可能在重启"（避免用户以为是自己的网）', () => {
    const src = require('node:fs').readFileSync(
      require('node:path').resolve(process.cwd(), 'src/services/analysis_gateway.ts'),
      'utf8',
    ) as string;
    expect(src).toContain('无法连接分析服务（可能是网络中断或服务正在重启）');
  });
});
