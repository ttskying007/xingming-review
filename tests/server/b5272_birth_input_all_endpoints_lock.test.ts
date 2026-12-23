/**
 * B5272 / B5273 —— **同一类"输入错报 500 / AI 坏了报 500"在其余端点也有**
 *
 * 真机实测（2026-11-29）：
 * ```
 * /api/couple-analysis  maleData.birthDateTime='1990/05/12 14:30' / '1990年5月12日' / 缺失 ⇒ 全部 500
 * /api/rectify-time     任意输入 ⇒ 500（真因：chatLLM 抛 404 Model "mistralai/ministral-14b" does not exist）
 * ```
 * 处置：
 *  - 合盘 / 时辰反推都走 canonical `readBirthParams` / `validateBirthDateTime`，**并用规范化后的值**；
 *  - 时辰反推的 LLM 调用单独 try/catch ⇒ 仍返回本地的 `hourCandidates` + `aiUnavailable`。
 *
 * 真机复验：合盘 `1990/05/12 14:30` → 200；时辰反推三种输入 → 200/200/400（candidates=12）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B5272/B5273 其余端点', () => {
  it('① 合盘：两侧都校验，并且**用规范化时间**（不是 raw）', () => {
    expect(SRC).toContain('normalizedTime.maleData');
    expect(SRC).toContain('normalizedTime.femaleData');
    expect(SRC).toContain('缺少一方资料（maleData / femaleData）');
    expect(SRC).not.toContain('Missing maleData or femaleData');
  });

  it('② 时辰反推：先校验出生时间，且 AI 失败单独捕获', () => {
    expect(SRC).toContain('缺少出生资料（birthData）');
    expect(SRC).not.toContain('Missing birthData');
    expect(SRC).toContain('aiUnavailable');
    // LLM 调用被包在 try 里（失败时仍返回本地结果）
    const i = SRC.indexOf("console.warn('[rectify-time] AI 不可用");
    expect(i).toBeGreaterThan(0);
    expect(SRC.slice(i - 900, i)).toContain('try {');
    expect(SRC.slice(i, i + 400)).toContain('hourCandidates');
  });

  it('③ 反证：rectify-time 里必须用 `response = await chatLLM({`（包在 try 里）', () => {
    const i = SRC.indexOf("console.warn('[rectify-time] AI 不可用");
    expect(i).toBeGreaterThan(0);
    const before = SRC.slice(i - 1200, i);
    expect(before).toContain('response = await chatLLM({');
    expect(before).not.toContain('const response = await chatLLM({');
  });

  it('④ 其余 AI 端点已有 classifyLlmFailure 兜底（不冒充 500）', () => {
    // interpret / verify / diagnose / chat 四处都有映射；只剩 rectify-time 是本地结果 + aiUnavailable
    expect((SRC.match(/classifyLlmFailure\(err, /g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
});
