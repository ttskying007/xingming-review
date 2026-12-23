import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3545 — 流式路径补齐「端点偏好」+ 修一个**顺序 bug**（让 401/403 的换端点成为可达分支）
 *
 * 两个问题：
 *  1. B3544 只给 `chatLLM` 加了「记住上次成功端点」，**`streamLLM` 漏了** —— 而 AI 对话走的正是流式。
 *  2. 更严重：两处重试循环都是**先 `isPermanent(err)` 抛错、后判断能否换端点**。
 *     401/403/404 同时在 `PERMANENT_STATUS` 与 `ENDPOINT_SWITCH_STATUS` 里 → 永远被先抛掉，
 *     「换端点」是不可达分支。**即 B3519 声称的「401/402/403 参与故障转移」对 401/403 并不成立**（402 才能走到）。
 *     实测：流式调用直接 `LLM API 请求失败（HTTP 401）`，而备端点其实可用。
 *
 * 修复后实测（`npx tsx` 直调 `streamLLM`）：
 *   流式 #1（冷，跨端点切换）→ **8.36s / 66 字符**
 *   流式 #2（命中记忆端点）  → **2.22s / 63 字符**
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server/llm_client.ts'), 'utf8');

describe('B3545 流式偏好与切换顺序', () => {
  it('锁1：streamLLM 使用端点偏好（preferredCandidate）并记录成功', () => {
    const start = src.indexOf('export async function* streamLLM');
    const seg = src.slice(start, start + 4000);
    expect(seg).toContain('preferredCandidate()');
    expect(seg).toContain('noteSuccess(config)');
    // 记忆端点存在时，主端点降为第一个备选
    expect(seg).toContain('...(preferred ? [resolveLLMConfig(req.model)] : [])');
  });

  it('锁2：两处重试循环都必须「先判断能否换端点，再判永久错误」', () => {
    // 流式
    const sStart = src.indexOf('export async function* streamLLM');
    const stream = src.slice(sStart, sStart + 4000);
    const iSwitchS = stream.indexOf('const canSwitch =');
    const iPermS = stream.indexOf('if (!canSwitch && isPermanent(err)) throw err;');
    expect(iSwitchS).toBeGreaterThan(-1);
    expect(iPermS).toBeGreaterThan(iSwitchS);
    // 非流式（withRetry）
    const retry = src.slice(src.indexOf('async function withRetry'));
    const iSwitchR = retry.indexOf('const canSwitch =');
    const iPermR = retry.indexOf('if (!canSwitch && isPermanent(err)) throw err;');
    expect(iSwitchR).toBeGreaterThan(-1);
    expect(iPermR).toBeGreaterThan(iSwitchR);
  });

  it('锁3：401/403/404 同时在两个集合里（因此顺序必须如上）', () => {
    expect(src).toContain('const PERMANENT_STATUS = [400, 401, 403, 404, 413];');
    expect(src).toContain('const ENDPOINT_SWITCH_STATUS = [401, 402, 403, 404];');
  });
});
