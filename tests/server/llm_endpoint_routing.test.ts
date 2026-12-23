// ════════════════════════════════════════════════════════════════════
// B387 多接口端点路由测试（llm_client.resolveLLMConfig + config_store.llm.endpoints）
// ════════════════════════════════════════════════════════════════════
// 场景：ExperientialLabs 免费模型簇（claude-fable-5.1/kimi-k3/gpt-6-astra/glm-5.3）
// 走独立 baseUrl（免 key），主端点 apinex 保持不变。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig, saveConfig } from '../../server/config_store';
import { resolveLLMConfig, chatLLM, LLMError } from '../../server/llm_client';

let tmpFile = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `cfg_b387_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  process.env.CONFIG_FILE = tmpFile;
  delete process.env.LLM_PROVIDER;
  delete process.env.LLM_BASE_URL;
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_MODEL;
  delete process.env.GEMINI_API_KEY;
});

afterEach(() => {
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

describe('B387 config_store llm.endpoints 读写', () => {
  it('saveConfig 写入 endpoints 后可读回且不丢失主端点字段', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT] } }, tmpFile);
    const cfg = loadConfig(tmpFile);
    expect(cfg.llm?.baseUrl).toBe(MAIN.baseUrl);
    expect(cfg.llm?.endpoints).toHaveLength(1);
    expect(cfg.llm?.endpoints?.[0].baseUrl).toBe('https://api.experientiallabs.ai/v1');
    expect(cfg.llm?.endpoints?.[0].models).toContain('kimi-k3');
  });
});

describe('B387 resolveLLMConfig 按模型路由', () => {
  it('未传 model → 主端点（行为不变）', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT] } }, tmpFile);
    const c = resolveLLMConfig();
    expect(c.baseUrl).toBe(MAIN.baseUrl);
    expect(c.model).toBe(MAIN.model);
    expect(c.apiKey).toBe(MAIN.apiKey);
  });

  it('model 命中端点清单 → 路由至该端点 baseUrl + 免 key configured=true', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT] } }, tmpFile);
    for (const m of ['claude-fable-5.1', 'kimi-k3', 'gpt-6-astra', 'glm-5.3']) {
      const c = resolveLLMConfig(m);
      expect(c.baseUrl).toBe('https://api.experientiallabs.ai/v1');
      expect(c.model).toBe(m);
      expect(c.apiKey).toBe(''); // 端点免 key（空串 ≠ 未配置）
      expect(c.configured).toBe(true);
      expect(c.provider).toBe('openai');
    }
  });

  it('model 不在端点清单 → 回落主端点', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT] } }, tmpFile);
    const c = resolveLLMConfig('deepseek-chat');
    expect(c.baseUrl).toBe(MAIN.baseUrl);
    expect(c.apiKey).toBe(MAIN.apiKey);
  });

  it('端点 apiKey 缺省 → 回落主 apiKey；显式空串 → 免 key', () => {
    saveConfig({ llm: { ...MAIN, endpoints: [{ ...LABS_ENDPOINT, apiKey: undefined }] } }, tmpFile);
    expect(resolveLLMConfig('kimi-k3').apiKey).toBe(MAIN.apiKey);
    saveConfig({ llm: { ...MAIN, endpoints: [LABS_ENDPOINT] } }, tmpFile);
    expect(resolveLLMConfig('kimi-k3').apiKey).toBe('');
  });

  it('无 endpoints 配置时传 model → 主端点（向后兼容）', () => {
    saveConfig({ llm: { ...MAIN } }, tmpFile);
    const c = resolveLLMConfig('kimi-k3');
    expect(c.baseUrl).toBe(MAIN.baseUrl);
  });
});

describe('B387 chatLLM 未配置端点拒绝', () => {
  it('无任何配置时 chatLLM 抛 LLMError', async () => {
    saveConfig({ llm: {} }, tmpFile);
    await expect(chatLLM({ prompt: 'hi', model: 'kimi-k3' })).rejects.toBeInstanceOf(LLMError);
  });
});
