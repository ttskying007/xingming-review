/**
 * B3696 锁：**AI 上游能不能用，要能一眼看到**（而不是等用户点了才知道）
 *
 * 由来（10-23 真实用户）：`LLM API 请求失败：HTTP 402（Daily check-in required to use free models…）`
 * —— 免费模型每天要手动签到，没签到期间所有 AI 功能都不可用；
 * 而 `/api/health` 一直显示"进程正常"，这个问题只有用户点下去才暴露。
 * B3695 修好了错误码（503 + 不需重试），但缺一个"现在 AI 到底能不能用"的只读状态。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { llmHealthSnapshot, resetLlmHealthForTest } from '../../server/llm_client.ts';

describe('B3696 AI 上游健康', () => {
  it('锁1：快照字段齐全（configured/provider/model/ready/lastFailure*），且不含凭据', () => {
    resetLlmHealthForTest();
    const s = llmHealthSnapshot();
    /**
     * B4204 迁移：B4203 把 health 拆成**两条通道**（文本 `ready` / 视觉 `visionReady`），
     * 字段从 8 个变 13 个。锁的**能力**不变：**必含这 8 个**，且新增字段只能是 `vision*` 前缀。
     */
    const keys = Object.keys(s).sort();
    for (const k of ['configured', 'lastFailureAt', 'lastFailureReason', 'lastFailureStatus', 'lastSuccessAt', 'model', 'provider', 'ready']) {
      expect(keys, `缺 ${k}`).toContain(k);
    }
    const extra = keys.filter((k) => !['configured', 'lastFailureAt', 'lastFailureReason', 'lastFailureStatus', 'lastSuccessAt', 'model', 'provider', 'ready'].includes(k));
    for (const k of extra) expect(k, `新增字段必须是 vision*：${k}`).toMatch(/^vision/);
    const raw = JSON.stringify(s);
    expect(raw).not.toMatch(/sk-|apiKey|Bearer /i);
  });

  it('锁2：未配置 key → ready=false（但不算失败，没有 lastFailure 也是 false）', () => {
    resetLlmHealthForTest();
    const s = llmHealthSnapshot();
    if (!s.configured) {
      expect(s.ready).toBe(false);
      expect(s.lastFailureAt).toBe(null);
    }
    expect(typeof s.ready).toBe('boolean');
  });

  it('锁3：已接进 /api/health（能力锁）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(src).toContain('aiLlm: llmHealthSnapshot()');
  });

  it('锁4：失败/成功都挂钩在真实请求路径上（源码能力锁：openai 两条路径都要 note）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'llm_client.ts'), 'utf8');
    expect(src).toContain('noteLlmFailure(err)');
    expect(src).toContain('noteLlmSuccess()');
    // 402 的人话说明必须提到"签到"（这是真实原因，不然运维看不懂）
    expect(src).toContain('每日签到');
  });
});

describe('B3696 自证输出', () => {
  it('锁5：verify:prod 会打印 AI 上游未就绪提示，但**不判失败**', () => {
    const src = require('node:fs').readFileSync('scripts/verify_prod.mjs', 'utf8') as string;
    expect(src).toContain('AI 上游未就绪');
    // 提示段落里不许出现 record(/process.exit（否则就等于把降级当故障）
    const block = src.slice(src.indexOf('B3696：'), src.indexOf('// ② 跑的是当前代码'));
    expect(block).not.toContain('record(');
    expect(block).not.toContain('process.exit');
  });
});
