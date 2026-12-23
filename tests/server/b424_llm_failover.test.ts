// ════════════════════════════════════════════════════════════════════
// B424 429 跨模型/端点故障转移测试
// 覆盖：buildFailoverCandidates 关闭=空/开启=候选序去重；chatLLM 429 换候选恢复；
//       永久错误不重试；主端点 model 无端点命中时候选回落。
// ════════════════════════════════════════════════════════════════════
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { saveConfig } from '../../server/config_store';
import { buildFailoverCandidates, chatLLM, resolveLLMConfig, LLMError } from '../../server/llm_client';

let tmpFile = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `cfg_b424_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  process.env.CONFIG_FILE = tmpFile;
  delete process.env.LLM_PROVIDER;
  delete process.env.LLM_BASE_URL;
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_MODEL;
  delete process.env.GEMINI_API_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  const tmp2 = `${tmpFile}.tmp`;
  if (fs.existsSync(tmp2)) fs.unlinkSync(tmp2);
  delete process.env.CONFIG_FILE;
});

const MAIN = {
  provider: 'openai' as const,
  baseUrl: 'https://api.apinex.bond/v1',
  apiKey: 'sk-main-test',
  model: 'free/gemini-3.8-flash',
};
const LABS_ENDPOINT = {
  label: 'ExperientialLabs 免费模型',
  baseUrl: 'https://api.experientiallabs.ai/v1',
  apiKey: '',
  models: ['claude-fable-5.1', 'kimi-k3', 'gpt-6-astra', 'glm-5.3'],
};
const XKIRO_ENDPOINT = {
  label: 'xkiro 免费模型',
  baseUrl: 'https://api.xkiro.com/v1',
  apiKey: 'sk-xkiro',
  models: ['deepseek/deepseek-v4.1-flash:free'],
};

/** 成功响应体（OpenAI 兼容 chat/completions） */
const okBody = (content: string) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ message: { content } }] }),
});
const rateLimited = () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'rate limited' } }) });

describe('B424 buildFailoverCandidates 候选构建', () => {
  it('failover429 未开启（缺省）→ 恒空数组，行为与 B387 一致', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT, XKIRO_ENDPOINT] } }, tmpFile);
    expect(buildFailoverCandidates('kimi-k3')).toEqual([]);
    expect(buildFailoverCandidates()).toEqual([]);
  });

  it('failover429=true → 同端点其他模型优先，再其他端点首选模型，最后主端点默认模型', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT, XKIRO_ENDPOINT], failover429: true } }, tmpFile);
    const c = buildFailoverCandidates('kimi-k3');
    const keys = c.map(x => `${x.baseUrl}|${x.model}`);
    // 同端点（experientiallabs）其余 3 个模型在前
    expect(keys.slice(0, 3)).toEqual([
      'https://api.experientiallabs.ai/v1|claude-fable-5.1',
      'https://api.experientiallabs.ai/v1|gpt-6-astra',
      'https://api.experientiallabs.ai/v1|glm-5.3',
    ]);
    // 其他端点首选模型（xkiro）
    expect(keys).toContain('https://api.xkiro.com/v1|deepseek/deepseek-v4.1-flash:free');
    // 主端点默认模型兜底
    expect(keys[keys.length - 1]).toBe(`https://api.apinex.bond/v1|${MAIN.model}`);
  });

  it('候选不含主候选自身，且同 baseUrl+model 去重', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT], failover429: true } }, tmpFile);
    const c = buildFailoverCandidates('kimi-k3');
    const primary = resolveLLMConfig('kimi-k3');
    expect(c.some(x => x.baseUrl === primary.baseUrl && x.model === primary.model)).toBe(false);
    const seen = new Set(c.map(x => `${x.baseUrl}|${x.model}`));
    expect(seen.size).toBe(c.length);
  });

  it('主端点请求（未传 model）→ 候选为各端点首选模型', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT], failover429: true } }, tmpFile);
    const c = buildFailoverCandidates();
    expect(c.map(x => `${x.baseUrl}|${x.model}`)).toEqual([
      'https://api.experientiallabs.ai/v1|claude-fable-5.1',
    ]);
  });
});

describe('B424 chatLLM 429 故障转移', () => {
  it('开启故障转移：主候选 429 → 换候选且实际改用候选 model（回归锁）', async () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT], failover429: true } }, tmpFile);
    const seen: Array<{ url: string; model: string }> = [];
    const fetchMock = vi.fn(async (url: string, init: { body?: string }) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      seen.push({ url, model: body.model ?? '' });
      // 只有 kimi-k3 限流；故障转移切到 claude-fable-5.1 后成功
      return body.model === 'kimi-k3' ? rateLimited() : okBody('failover-ok');
    });
    vi.stubGlobal('fetch', fetchMock);

    const out = await chatLLM({ prompt: 'hi', model: 'kimi-k3' });
    expect(out).toBe('failover-ok');
    expect(seen.length).toBeGreaterThanOrEqual(2);
    // 首次为请求指定的 kimi-k3，其后必须真的换成候选模型的 model（B424 回归点）
    expect(seen[0].model).toBe('kimi-k3');
    expect(seen[0].url).toContain('api.experientiallabs.ai');
    expect(seen[1].model).not.toBe('kimi-k3');
    expect(seen[1].model).toBe('claude-fable-5.1');
  }, 15000);

  it('关闭故障转移：主候选 429 始终不换候选（全请求同一 model）', async () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT] } }, tmpFile); // failover429 缺省 false
    const models: string[] = [];
    const fetchMock = vi.fn(async (_url: string, init: { body?: string }) => {
      models.push((JSON.parse(String(init?.body ?? '{}')) as { model?: string }).model ?? '');
      return rateLimited();
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(chatLLM({ prompt: 'hi', model: 'kimi-k3' })).rejects.toBeInstanceOf(LLMError);
    expect(models.every(m => m === 'kimi-k3')).toBe(true);
    expect(new Set(models).size).toBe(1);
  }, 20000);

  // B3545 变更契约：401/403/404 属「该端点对本账号不可用」——**有候选就换端点**，
  // 无候选才一次即抛（原实现因 isPermanent 先抛，换端点分支不可达；实测流式 401 直接失败）。
  it('401 无候选：仅一次请求即抛（保持“不重试同一候选”意图）', async () => {
    saveConfig({ llm: { ...MAIN, endpoints: [], failover429: true } }, tmpFile);
    const fetchMock = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'bad key' } }) }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(chatLLM({ prompt: 'hi', model: 'kimi-k3' })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('401 有候选：换端点再试（不同 key 可能可用）', async () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT], failover429: true } }, tmpFile);
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      // 第一次 401（主端点 key 无效），第二次 200（候选端点可用）
      return calls === 1
        ? { ok: false, status: 401, json: async () => ({ error: { message: 'bad key' } }) }
        : { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'ok' } }] }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const out = await chatLLM({ prompt: 'hi', model: 'kimi-k3' });
    expect(out).toBe('ok');
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});