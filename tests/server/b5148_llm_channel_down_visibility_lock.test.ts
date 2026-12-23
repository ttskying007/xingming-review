/**
 * B5148 —— **AI 通道 8 个候选组合全部不可用，但巡检只说"首次调用可能 402"**
 *
 * 实测（`npm run check:llm-endpoints`，2026-11-27 本机）：
 * ```
 * ⚠️ (primary)              free/gemini-3.8-flash   402  This model is currently available only with a subscription
 * ⚠️ ExperientialLabs        claude-fable-5.1/kimi-k3/gpt-6-astra  401  A valid gateway Bearer key is required
 * ⚠️ apinex（新key）          free/kimi-k3 …          402  Top up $5 …
 * ⚠️ xkiro                   mistralai/ministral-14b 404  Model "…" does not exist
 * 可用组合 0/8
 * ```
 * ⇒ AI 对话 / 阐释 / 审计**全部实质不可用**（每请求最终 503 `model_missing`）。
 *
 * 这是**帐号与模型名的外部状态**（充值/签到/换模型），不是本仓代码问题；
 * 但巡检此前只说"首次调用可能 402，需到 apinex.bond 签到"—— 读者会以为那只是一次偶发额度问题。
 * 本批把巡检文案改成**指到那条一次跑完的命令**，并写清"N/M = 0 意味着什么"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5148 AI 通道不可用要能被一眼查清', () => {
  it('① 巡检文案指到 `check:llm-endpoints`，并说明"可用组合 N/M"', () => {
    expect(PATROL).toContain('check:llm-endpoints');
    expect(PATROL).toContain('可用组合');
    expect(PATROL).toContain('0/8');      // 本机实测证据写进文案，避免下次重新摸索
  });

  it('② 该命令真实存在（否则提示会把人引到死路）', () => {
    expect(PKG.scripts['check:llm-endpoints']).toContain('scripts/check_llm_endpoints.mjs');
    expect(fs.existsSync('scripts/check_llm_endpoints.mjs')).toBe(true);
  });

  it('③ 反证·巡检不自己出站（8 次 × ~1s 会拖垮每日常规检查）', () => {
    // 只允许"指向命令"的字符串，不允许在巡检里 import 端点检查器
    expect(PATROL).not.toContain("from './check_llm_endpoints");
    expect(PATROL).not.toContain('checkLlmEndpoints(');
  });

  it('④ 三种失败原因都要在文案里点名（402 订阅/充值、401 缺 key、404 模型名失效）', () => {
    expect(PATROL).toMatch(/402/);
    expect(PATROL).toMatch(/401/);
    expect(PATROL).toMatch(/404/);
  });

  /**
   * **B5152** —— 汇总行必须写出**分母**。
   *
   * 现场：`check:llm-endpoints` 的 `--models` 默认 3，于是打「可用组合 0/8」——
   * 而配置里其实有 **13** 个端点模型（其中 2 个已被上游下架，404）。
   * 只探 3 个 ⇒ 读者会以为"一共就 8 个组合"。现在默认探全部，且**即使只探一部分也要写出 "配置里共 N 个"**。
   */
  it('⑤ 汇总行必须写出配置里的总数（分母），且默认探全部', () => {
    const s = fs.readFileSync('scripts/check_llm_endpoints.mjs', 'utf8');
    expect(s).toContain('配置里共');
    expect(s).toContain('本次只探了');
    expect(s).toMatch(/argOf\('--models', '0'\)/);      // 默认 0 = 全部
    expect(s).toContain('MODELS_PER_EP > 0 ? allModels.slice(0, MODELS_PER_EP) : allModels');
  });
});
