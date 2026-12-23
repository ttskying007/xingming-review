/**
 * B1762 公告缓存锁（B2454 诚实修锁：代码对，锁旧）：
 * B1866 起组件优先走 announcement-quad 合并端点（1 req 替代 4 req），失败才回退逐键并行——
 * 锁仍按 B1762 时代断言 4 req → 漂移（实得 1）。服务端 content.ts L34 quad 端点在位，
 * 代码演进正确，锁同步演进：命中 quad → 1 req；quad 失败回退 → 4 req。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { fetchAnnouncement } from '../../src/components/common/AnnouncementModal.tsx';

function mockFetchOk(html: string) {
  return vi.fn(async () => ({ ok: true, json: async () => ({ html }) })) as unknown as typeof fetch;
}

// node 环境无 sessionStorage：用内存 fake
const memStore = (() => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
})();

describe('B1762 公告缓存锁', () => {
  beforeEach(() => {
    memStore.clear();
    vi.stubGlobal('sessionStorage', memStore);
    vi.restoreAllMocks();
  });

  it('源码锚：TTL 常量 + 缓存 key + force 旁路', () => {
    const src = readFileSync('src/components/common/AnnouncementModal.tsx', 'utf-8');
    expect(src).toContain('ANN_CACHE_TTL_MS = 5 * 60 * 1000');
    expect(src).toContain("ANN_CACHE_KEY = 'xmsy_announcement_cache'");
    expect(src).toContain('export async function fetchAnnouncement(force = false)');
    expect(src).toContain('writeAnnCache(result)');
  });

  it('行为：命中缓存第二次调用零请求；null 结果也缓存；force 旁路重拉', async () => {
    const f = mockFetchOk('<p>公告</p>');
    vi.stubGlobal('fetch', f);
    // enabled 未开启 → null 也应缓存（quad 端点优先：1 req；mockFetchOk 返回 {html} 无 body 键 → 回退逐键 4 req）
    const a1 = await fetchAnnouncement();
    expect(a1).toBeNull();
    expect(f).toHaveBeenCalledTimes(5); // quad 1 + 回退逐键 4
    const a2 = await fetchAnnouncement();
    expect(a2).toBeNull();
    expect(f).toHaveBeenCalledTimes(5); // 缓存命中，零新增请求
    // force 旁路
    await fetchAnnouncement(true);
    expect(f).toHaveBeenCalledTimes(10); // quad 1 + 回退逐键 4，再一轮
  });

  it('行为：开启公告时缓存返回完整四元组', async () => {
    let calls = 0;
    const f = vi.fn(async (url: unknown) => {
      calls++;
      const key = String(url).split('/').pop();
      // B2454 修锁：quad 端点返回四元组原生形状（对齐 content.ts L34），逐键端点返回 {html}
      if (key === 'announcement-quad') {
        return { ok: true, json: async () => ({ body: '<p>正文</p>', title: '标题', enabled: 'on', ver: 'v2' }) };
      }
      const map: Record<string, string> = {
        announcement: '<p>正文</p>', 'announcement-title': '标题',
        'announcement-enabled': 'on', 'announcement-ver': 'v2',
      };
      return { ok: true, json: async () => ({ html: map[key] ?? '' }) };
    }) as unknown as typeof fetch;
    vi.stubGlobal('fetch', f);
    const a = await fetchAnnouncement();
    expect(a).toEqual({ enabled: true, title: '标题', body: '<p>正文</p>', ver: 'v2' });
    expect(calls).toBe(1); // B1866 quad 合并端点命中：1 req 替代 4 req
    const b = await fetchAnnouncement();
    expect(b).toEqual(a);
    expect(calls).toBe(1); // 缓存命中
  });
});
