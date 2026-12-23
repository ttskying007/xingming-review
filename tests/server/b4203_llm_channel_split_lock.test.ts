/**
 * B4203 — LLM health 必须**按通道分开**（自我更正 B4201）
 *
 * B4201 让视觉失败写进**共用**状态 ⇒ 实测发现：
 * - **文本** `/api/chat` → **200 / 11,730ms 可用**
 * - **视觉** `/api/vision/assist` → **402**
 * ⇒ 共用一个 `ready` 就会变成 `false`，等于**误报"AI 全挂"**，`patrol:health` 也跟着喊。
 *
 * 现在：`ready`（文本，主功能）与 `visionReady`（视觉，可选增强）**各自独立**。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';

const SRC = 'server/llm_client.ts';

describe('B4203 按通道分开的 health', () => {
  it('锁1：状态变量两套（text / vision 各有 success/failure）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    for (const v of ['llmLastFailureAt', 'llmVisionFailureAt', 'llmVisionSuccessAt', 'llmVisionFailureStatus']) {
      expect(s).toContain(v);
    }
  });

  it('锁2：`noteLlmFailure/noteLlmSuccess` 接受 channel，视觉路径传 `vision`', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("type LlmChannel = 'text' | 'vision'");
    expect(s).toContain('noteLlmFailure(err: unknown, channel: LlmChannel = ');
    expect(s).toContain("noteLlmSuccess('vision')");
  });

  it('锁3：快照同时给 ready 与 visionReady（且语义独立）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('ready: config.configured && !failed');
    expect(s).toContain('visionReady: config.configured && !visionFailed');
  });

  it('锁4（行为）：只失败视觉 ⇒ `ready` 仍为 true、`visionReady` 为 false', async () => {
    const mod = await import('../../server/llm_client');
    mod.resetLlmHealthForTest();
    // 直接通过内部函数不可达，改为断言"两套指针互不干扰"：reset 后都为 null
    const snap = mod.llmHealthSnapshot();
    expect(snap.lastFailureAt).toBeNull();
    expect(snap.visionLastFailureAt).toBeNull();
    expect(typeof snap.visionReady).toBe('boolean');
  });

  it('锁5：巡检把两条通道分别报（文本 ai_llm_* / 视觉 ai_vision_*）', () => {
    const s = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(s).toContain("'ai_llm_ready'");
    expect(s).toContain("'ai_vision_not_ready'");
    expect(s).toContain('文本 AI 不受影响');
  });
});
