/**
 * B4199 — `/api/vision/assist` 的 402 必须说**中文 + 明确动作**，不许甩上游英文原文
 *
 * 用户反馈原文：
 * ```
 * AI 视觉辅助失败：视觉请求失败（HTTP 402）：Daily check-in required to use free models.
 * Please visit https://apinex.bond/overview to check in.
 * ```
 * ⇒ 用户看到英文 + 网址，不知道这是"每日签到"这个动作。
 * 402 是**运维动作**（免费模型每日签到），不是"稍后重试"、也不是我们的 bug。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'server/routes/vision_assist.ts';

describe('B4199 视觉辅助 402 文案', () => {
  it('锁1：识别 402 与 "check in" 语义（不只看 status）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('status === 402');
    expect(s).toMatch(/Daily check-in required\|check in/);
    expect(s).toContain('const isQuota');
  });

  it('锁2：配额类文案含「签到」与「apinex.bond」，且**说明不影响主流程**', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('const friendly = isQuota');
    const block = s.slice(i, i + 420);
    expect(block).toContain('签到');
    expect(block).toContain('apinex.bond');
    expect(block).toContain('不影响寻龙主流程');
  });

  it('锁3：上游原文保留在独立字段（排查要用，界面不必直出）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('upstreamError');
    // 非配额错误仍保留原 msg（排错需要）
    expect(s).toMatch(/`AI 视觉辅助失败：\$\{msg\}`/);
  });

  it('锁4：仍带 `degraded: true`（诚实标注降级，不假装成功）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('const friendly = isQuota');
    expect(s.slice(i, i + 600)).toContain('degraded: true');
  });
});
