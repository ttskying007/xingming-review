import { describe, it, expect, vi, afterEach } from 'vitest';
import { identifyKnowledge } from '../../批命/services/knowledgeService.ts';

/**
 * B3549 — 批命 ↔ 主应用「知识库关键字识别」API 契约锁
 *
 * 背景（B3547/B3548）：`批命/` 独立部署、零测试。它与主应用之间只有两条真实契约，
 * 其中一条就是这个服务：`GET {apiBase}/api/knowledge/identify?text=…` + `X-Profile-Token`。
 * 契约写错（路径/头名/字段名）时 tsc 不会红，但线上会「识别不到人」。
 *
 * 与服务端对照（`server/routes/knowledge_base.ts`）：路径 `/api/knowledge/identify`、鉴权头 `X-Profile-Token`、
 * 返回 `{ candidates: [...] }`。
 */
afterEach(() => vi.unstubAllGlobals());

describe('B3549 批命知识库契约', () => {
  it('锁1：请求路径与鉴权头正确、text 被 encodeURIComponent', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: { headers?: Record<string, string> }) => {
      calls.push({ url, headers: init?.headers ?? {} });
      return { ok: true, status: 200, json: async () => ({ candidates: [] }) };
    }));
    await identifyKnowledge('张三 138/0000 ping@x.com', 'tok-123', 'https://api.example.com');
    expect(calls).toHaveLength(1);
    expect(calls[0].url.startsWith('https://api.example.com/api/knowledge/identify?text=')).toBe(true);
    // 中文/斜杠/@ 必须被编码
    expect(calls[0].url).toContain('%E5%BC%A0%E4%B8%89');
    expect(calls[0].url).not.toContain(' ');
    expect(calls[0].headers['X-Profile-Token']).toBe('tok-123');
  });

  it('锁2：无 token 时不带鉴权头（随服务端策略走）', async () => {
    const calls: Array<Record<string, string>> = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: { headers?: Record<string, string> }) => {
      calls.push(init?.headers ?? {});
      return { ok: true, status: 200, json: async () => ({ candidates: [] }) };
    }));
    await identifyKnowledge('李四', '', 'http://localhost:3000');
    expect(calls[0]['X-Profile-Token']).toBeUndefined();
  });

  it('锁3：非 2xx 返回 ok:false 且带服务端 error 或状态码；网络异常降级为中文提示', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: '令牌无效' }) })));
    expect(await identifyKnowledge('x', 't', 'http://a')).toEqual({ ok: false, candidates: [], error: '令牌无效' });

    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503, json: async () => { throw new Error('bad json'); } })));
    const r = await identifyKnowledge('x', 't', 'http://a');
    expect(r.ok).toBe(false);
    expect(r.error).toContain('503');

    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNREFUSED'); }));
    expect((await identifyKnowledge('x', 't', 'http://a')).error).toBe('无法连接资料服务');
  });

  it('锁4：成功时原样透传 candidates（服务端契约字段不重命名）', async () => {
    const candidates = [{ person: { id: 'p1', identity: '命主', relation: '', name: '张三', profile: { 手机: '138' } }, matched: [{ dimension: '手机', keyword: '138' }], confidence: 0.9 }];
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ candidates }) })));
    const r = await identifyKnowledge('138', 't', 'http://a');
    expect(r.ok).toBe(true);
    expect(r.candidates).toEqual(candidates);
  });
});
