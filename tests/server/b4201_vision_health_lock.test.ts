/**
 * B4201 — **视觉模型的失败必须进 llm health**（用户反馈暴露）
 *
 * 现场：`/api/health.aiLlm` 显示 `ready: true`，而 `/api/vision/assist` **实际 402**，
 * `lastFailureAt/Status/Reason` **全 null** —— 因为视觉路径 `openaiVisionOnce` 从来没调 `noteLlmFailure`
 * （文本路径 `openaiChatOnce` 是调了的）。
 * ⇒ "视觉模型今天签到没签到"只能靠用户报错才知道。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'server/llm_client.ts';

describe('B4201 视觉路径的 health 记录', () => {
  it('锁1：`openaiVisionOnce` 里失败与成功都会记 health', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('async function openaiVisionOnce');
    const j = s.indexOf('async function geminiVisionOnce');
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
    const body = s.slice(i, j);
    // B4203：视觉路径必须**带 channel='vision'**（与文本分开记，否则视觉 402 会误报文本不可用）
    expect(body).toContain("noteLlmFailure(e, 'vision')");   // 非 2xx
    expect(body).toContain("noteLlmSuccess('vision')");      // 成功
    expect((body.match(/noteLlmFailure\(e, 'vision'\)/g) ?? []).length).toBeGreaterThanOrEqual(2); // 含超时
  });

  it('锁2：文本路径的记录没被破坏（两处都要有）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('async function openaiChatOnce');
    const body = s.slice(i, i + 1200);
    expect(body).toContain('noteLlmFailure(err)');
    expect(body).toContain('noteLlmSuccess()');
  });

  it('锁3：402 的 reason 文案指出「需每日签到」（不是只说 HTTP 402）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('function noteLlmFailure');
    const body = s.slice(i, i + 700);
    expect(body).toContain('402');
    expect(body).toContain('签到');
  });

  it('锁4：`ready` 的定义是"已配置且最近没有更新的失败"', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('export function llmHealthSnapshot');
    const body = s.slice(i, i + 900);
    expect(body).toContain('ready: config.configured && !failed');
  });
});
