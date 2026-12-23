import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { clearPreferredEndpointForTest } from '../../server/llm_client.ts';

/**
 * B3544 — 记住「上次成功的 LLM 端点」（TTL 内优先），减少每次都先撞已知 402 的主端点
 *
 * 实据（B3543 巡检）：主端点 apinex 免费模型 **402 需每日签到**、ExperientialLabs **401 无 key**，
 * 唯一可用是 xkiro/`mistralai/ministral-14b`。每次请求都从主端点开始试 → 白白付出失败与重试代价。
 *
 * 实测（dist :3145，`/api/interpret`，真实报告载荷）：
 *   命例1 冷（先撞主端点）→ **79.9s**
 *   命例2（记忆端点优先）→ 53.7s（此时 xkiro 侧限流，仍在候选链里重试）
 *   命例1 再来 → **1.24s**（记忆端点头部命中；输出与首次逐字相同 = 同 prompt + temperature 0.1 的确定性）
 * → 稳态明显更快，但**上游配额仍是主要变量**，不能承诺固定耗时。
 */
const root = resolve(__dirname, '../..');

describe('B3544 LLM 端点偏好', () => {
  it('锁1：实现存在且可清空（测试/运维可复位）', () => {
    const s = readFileSync(resolve(root, 'server/llm_client.ts'), 'utf8');
    expect(s).toContain('function noteSuccess');
    expect(s).toContain('function preferredCandidate');
    expect(s).toContain('LLM_PREFER_TTL_MS');
    expect(typeof clearPreferredEndpointForTest).toBe('function');
    expect(() => clearPreferredEndpointForTest()).not.toThrow();
  });

  it('锁2：chatLLM 把「记忆端点」排到主端点之前，且成功时记录', () => {
    const s = readFileSync(resolve(root, 'server/llm_client.ts'), 'utf8');
    const seg = s.slice(s.indexOf('export async function chatLLM'), s.indexOf('export function buildFailoverCandidates'));
    expect(seg).toContain('preferredCandidate()');
    expect(seg).toContain('noteSuccess(');
    // 顺序：preferred 在前、primary 在后
    expect(seg.indexOf('preferred, primary')).toBeGreaterThan(-1);
  });

  it('锁3：TTL 到期会丢弃记忆（防上游恢复后仍走弱模型）', () => {
    const s = readFileSync(resolve(root, 'server/llm_client.ts'), 'utf8');
    const seg = s.slice(s.indexOf('function preferredCandidate'), s.indexOf('function preferredCandidate') + 700);
    expect(seg).toContain('PREFER_TTL_MS');
    expect(seg).toContain('preferredEndpoint = null');
  });
});
